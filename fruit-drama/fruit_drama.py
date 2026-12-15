#!/usr/bin/env python3
"""
Fruit Drama : fabrique une vidéo TikTok à partir d'un fichier episode.json.

  1. construit un prompt anglais complet pour chaque scène
     (avec la description EXACTE des personnages présents) ;
  2. envoie chaque prompt à une IA vidéo (via fal.ai) et télécharge les clips ;
  3. assemble le tout avec ffmpeg (transitions, sous-titres, musique) ;
  4. exporte un MP4 1080x1920 + un fichier texte description/hashtags.

Usage le plus simple :
    python fruit_drama.py episode.json --dry-run     # voir les prompts, gratuit
    python fruit_drama.py episode.json               # vraie génération (payant)
"""

from __future__ import annotations

import argparse
import json
import os
import random
import shutil
import subprocess
import sys
import time
from pathlib import Path

import requests
from dotenv import load_dotenv

DOSSIER_SCRIPT = Path(__file__).resolve().parent
DOSSIER_MUSIQUE = DOSSIER_SCRIPT / "music"
DOSSIER_SORTIE = DOSSIER_SCRIPT / "output"

LARGEUR, HAUTEUR, IMAGES_PAR_SECONDE = 1080, 1920, 30
NB_RELANCES = 2            # une scène ratée est relancée jusqu'à 2 fois
DELAI_MAX_SCENE = 15 * 60  # secondes d'attente max pour un clip
EXTENSIONS_MUSIQUE = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"}

NEGATIF = "subtitles, captions, on-screen text, watermark, logo, extra characters, deformed faces, blurry"


# ---------------------------------------------------------------------------
# Modèles vidéo disponibles (tous via fal.ai, une seule clé API)
# Les prix sont indicatifs (décembre 2026) : vérifie sur fal.ai avant de lancer.
# ---------------------------------------------------------------------------

def _payload_veo(prompt: str, duree: int) -> dict:
    return {
        "prompt": prompt,
        "aspect_ratio": "9:16",
        "duration": f"{duree}s",
        "resolution": "1080p",
        "generate_audio": True,
        "negative_prompt": NEGATIF,
    }


def _payload_kling(prompt: str, duree: int) -> dict:
    return {
        "prompt": prompt,
        "aspect_ratio": "9:16",
        "duration": str(duree),
        "generate_audio": True,
        "negative_prompt": NEGATIF,
    }


MODELES = {
    "veo3.1-fast": {
        "endpoint": "fal-ai/veo3.1/fast",
        "prix_par_seconde": 0.15,
        "durees": [4, 6, 8],
        "payload": _payload_veo,
        "info": "Google Veo 3.1 Fast : meilleur rapport qualité/prix, dialogues + lip-sync",
    },
    "veo3.1": {
        "endpoint": "fal-ai/veo3.1",
        "prix_par_seconde": 0.40,
        "durees": [4, 6, 8],
        "payload": _payload_veo,
        "info": "Google Veo 3.1 standard : qualité maximale, ~3x plus cher",
    },
    "veo3.1-lite": {
        "endpoint": "fal-ai/veo3.1/lite",
        "prix_par_seconde": 0.08,
        "durees": [4, 6, 8],
        "payload": _payload_veo,
        "info": "Google Veo 3.1 Lite : le moins cher, qualité un peu en dessous",
    },
    "kling-2.6": {
        "endpoint": "fal-ai/kling-video/v2.6/pro/text-to-video",
        "prix_par_seconde": 0.14,
        "durees": [5, 10],
        "payload": _payload_kling,
        "info": "Kling 2.6 Pro avec audio : clips de 5 ou 10 s",
    },
}
MODELE_PAR_DEFAUT = "veo3.1-fast"


# ---------------------------------------------------------------------------
# Petits utilitaires
# ---------------------------------------------------------------------------

def erreur(message: str) -> None:
    print(f"\n❌ {message}", file=sys.stderr)
    sys.exit(1)


def titre(message: str) -> None:
    print(f"\n=== {message} ===")


def duree_supportee(modele: dict, souhaitee: float) -> int:
    """Choisit la durée autorisée par le modèle la plus proche de celle demandée."""
    return min(modele["durees"], key=lambda d: (abs(d - souhaitee), -d))


# ---------------------------------------------------------------------------
# 1. Lecture et vérification de l'épisode
# ---------------------------------------------------------------------------

def charger_episode(chemin: Path) -> dict:
    if not chemin.exists():
        erreur(f"Fichier introuvable : {chemin}")
    try:
        episode = json.loads(chemin.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        erreur(f"{chemin} n'est pas un JSON valide (ligne {e.lineno}, colonne {e.colno}) : {e.msg}")

    persos = episode.get("personnages")
    scenes = episode.get("scenes")
    if not isinstance(persos, dict) or not persos:
        erreur('Il manque la section "personnages" (nom -> description en anglais).')
    if not isinstance(scenes, list) or not scenes:
        erreur('Il manque la liste "scenes".')

    for i, scene in enumerate(scenes, start=1):
        if not scene.get("action"):
            erreur(f'La scène {i} n\'a pas de champ "action".')
        for nom in personnages_de_la_scene(scene):
            if nom not in persos:
                erreur(f'Scène {i} : le personnage "{nom}" n\'est pas décrit dans "personnages".')

    episode.setdefault("id", chemin.stem)
    episode.setdefault("titre", episode["id"])
    return episode


def personnages_de_la_scene(scene: dict) -> list[str]:
    """Personnages listés + tous ceux qui parlent (sans doublon, dans l'ordre)."""
    noms = list(scene.get("personnages", []))
    for ligne in scene.get("dialogues", []):
        if ligne.get("personnage") and ligne["personnage"] not in noms:
            noms.append(ligne["personnage"])
    return noms


# ---------------------------------------------------------------------------
# 2. Construction des prompts
# ---------------------------------------------------------------------------

def construire_prompt(episode: dict, scene: dict) -> str:
    style = episode.get(
        "style",
        "Hyperrealistic Pixar-style 3D animation, cinematic lighting, highly detailed textures",
    )
    morceaux = [
        f"Vertical 9:16 portrait video for TikTok. {style}.",
    ]
    if scene.get("lieu"):
        morceaux.append(f"Setting: {scene['lieu']}.")

    noms = personnages_de_la_scene(scene)
    if noms:
        lignes = [f"- {nom}: {episode['personnages'][nom]}." for nom in noms]
        morceaux.append(
            "Characters in this scene (keep their appearance EXACTLY as described, "
            "identical in every shot; no other characters):\n" + "\n".join(lignes)
        )

    morceaux.append(f"Action: {scene['action']}")
    if scene.get("camera"):
        morceaux.append(f"Camera: {scene['camera']}.")

    dialogues = scene.get("dialogues", [])
    if dialogues:
        lignes = []
        for d in dialogues:
            ton = f" ({d['ton']})" if d.get("ton") else ""
            lignes.append(f'{d["personnage"]}{ton} says in French: "{d["texte"]}"')
        morceaux.append(
            "Dialogue, spoken in French with natural lip sync, in this order:\n" + "\n".join(lignes)
        )

    ambiance = scene.get("ambiance_sonore", "subtle ambient sound effects matching the scene")
    morceaux.append(f"Audio: {ambiance}. No background music. No subtitles, no on-screen text.")
    return "\n\n".join(morceaux)


# ---------------------------------------------------------------------------
# 3. Génération des clips via fal.ai
# ---------------------------------------------------------------------------

class ErreurAPI(Exception):
    pass


def generer_clip(cle: str, modele: dict, prompt: str, duree: int, destination: Path) -> None:
    """Envoie un prompt à fal.ai, attend le résultat et télécharge le MP4."""
    entetes = {"Authorization": f"Key {cle}", "Content-Type": "application/json"}
    r = requests.post(
        f"https://queue.fal.run/{modele['endpoint']}",
        headers=entetes,
        json=modele["payload"](prompt, duree),
        timeout=60,
    )
    if r.status_code in (401, 403):
        raise ErreurAPI("Clé API refusée : vérifie FAL_KEY dans ton fichier .env et ton crédit fal.ai.")
    if r.status_code >= 400:
        raise ErreurAPI(f"Requête refusée ({r.status_code}) : {r.text[:300]}")
    tache = r.json()
    url_statut, url_resultat = tache["status_url"], tache["response_url"]

    debut = time.time()
    dernier_statut = None
    while True:
        if time.time() - debut > DELAI_MAX_SCENE:
            raise ErreurAPI("Délai dépassé : la génération a pris trop de temps.")
        s = requests.get(url_statut, headers=entetes, timeout=30)
        if s.status_code >= 400:
            raise ErreurAPI(f"Erreur en suivant la génération ({s.status_code}) : {s.text[:300]}")
        statut = s.json().get("status")
        if statut != dernier_statut:
            print(f"      … {statut} ({int(time.time() - debut)} s)")
            dernier_statut = statut
        if statut == "COMPLETED":
            break
        if statut not in ("IN_QUEUE", "IN_PROGRESS"):
            raise ErreurAPI(f"Statut inattendu : {s.text[:300]}")
        time.sleep(5)

    res = requests.get(url_resultat, headers=entetes, timeout=60)
    if res.status_code >= 400:
        raise ErreurAPI(f"La génération a échoué ({res.status_code}) : {res.text[:300]}")
    try:
        url_video = res.json()["video"]["url"]
    except (KeyError, TypeError, ValueError):
        raise ErreurAPI(f"Réponse sans vidéo : {res.text[:300]}")

    temporaire = destination.with_suffix(".part")
    with requests.get(url_video, stream=True, timeout=120) as video:
        video.raise_for_status()
        with open(temporaire, "wb") as f:
            for bloc in video.iter_content(chunk_size=1 << 20):
                f.write(bloc)
    temporaire.replace(destination)


def generer_toutes_les_scenes(cle, modele, episode, prompts, dossier_clips: Path, forcer: bool) -> list:
    """Retourne la liste des clips (Path ou None si la scène a échoué)."""
    clips = []
    total = len(prompts)
    for i, (scene, prompt) in enumerate(zip(episode["scenes"], prompts), start=1):
        destination = dossier_clips / f"scene_{i:02d}.mp4"
        if destination.exists() and not forcer:
            print(f"  Scène {i}/{total} : déjà générée, je la réutilise ({destination.name})")
            clips.append(destination)
            continue

        duree = duree_supportee(modele, scene.get("duree", 8))
        reussi = False
        for tentative in range(1, NB_RELANCES + 2):
            libelle = "" if tentative == 1 else f" (relance {tentative - 1}/{NB_RELANCES})"
            print(f"  Scène {i}/{total} : génération de {duree} s{libelle}…")
            try:
                generer_clip(cle, modele, prompt, duree, destination)
                print(f"    ✅ OK -> {destination.name}")
                reussi = True
                break
            except (ErreurAPI, requests.RequestException, KeyError, ValueError) as e:
                print(f"    ⚠️  Échec : {e}")
                if tentative <= NB_RELANCES:
                    time.sleep(10)
        if not reussi:
            print(f"    ❌ Scène {i} abandonnée après {NB_RELANCES} relances, je continue.")
        clips.append(destination if reussi else None)
    return clips


# ---------------------------------------------------------------------------
# 4. Assemblage avec ffmpeg
# ---------------------------------------------------------------------------

def lancer(commande: list[str], dossier: Path | None = None) -> None:
    resultat = subprocess.run(commande, cwd=dossier, capture_output=True, text=True)
    if resultat.returncode != 0:
        print(resultat.stderr[-2000:], file=sys.stderr)
        erreur("ffmpeg a rencontré une erreur (détails ci-dessus).")


def sonder(fichier: Path) -> tuple[float, bool]:
    """Retourne (durée en secondes, le fichier a-t-il une piste audio ?)."""
    sortie = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type",
         "-of", "json", str(fichier)],
        capture_output=True, text=True,
    )
    if sortie.returncode != 0:
        erreur(f"Impossible de lire le clip {fichier} (fichier abîmé ?).")
    infos = json.loads(sortie.stdout)
    duree = float(infos["format"]["duration"])
    audio = any(s.get("codec_type") == "audio" for s in infos.get("streams", []))
    return duree, audio


def normaliser_clip(source: Path, cible: Path) -> float:
    """Met un clip au format 1080x1920, 30 i/s, audio stéréo 48 kHz. Retourne sa durée."""
    _, a_de_l_audio = sonder(source)
    commande = ["ffmpeg", "-y", "-i", str(source)]
    if not a_de_l_audio:
        commande += ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
    commande += [
        "-vf", (f"scale={LARGEUR}:{HAUTEUR}:force_original_aspect_ratio=increase,"
                f"crop={LARGEUR}:{HAUTEUR},fps={IMAGES_PAR_SECONDE},setsar=1,format=yuv420p"),
        "-af", "aresample=48000", "-ac", "2",
        "-map", "0:v:0", "-map", "0:a:0" if a_de_l_audio else "1:a:0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-c:a", "aac", "-b:a", "192k", "-shortest", str(cible),
    ]
    lancer(commande)
    return sonder(cible)[0]


def enchainer_clips(clips: list[Path], durees: list[float], transition: float, cible: Path) -> list[float]:
    """Colle les clips avec un fondu court. Retourne l'instant de début de chaque clip."""
    if len(clips) == 1:
        shutil.copy(clips[0], cible)
        return [0.0]

    transition = min(transition, min(durees) / 2)
    commande = ["ffmpeg", "-y"]
    for c in clips:
        commande += ["-i", str(c)]

    filtres, debuts = [], [0.0]
    v_prec, a_prec, decalage = "[0:v]", "[0:a]", 0.0
    for k in range(1, len(clips)):
        decalage += durees[k - 1] - transition
        debuts.append(decalage)
        v_sortie, a_sortie = f"[v{k}]", f"[a{k}]"
        filtres.append(f"{v_prec}[{k}:v]xfade=transition=fade:duration={transition:.3f}:offset={decalage:.3f}{v_sortie}")
        filtres.append(f"{a_prec}[{k}:a]acrossfade=d={transition:.3f}{a_sortie}")
        v_prec, a_prec = v_sortie, a_sortie

    commande += [
        "-filter_complex", ";".join(filtres), "-map", v_prec, "-map", a_prec,
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", str(cible),
    ]
    lancer(commande)
    return debuts


def _temps_ass(t: float) -> str:
    t = max(t, 0)
    h, reste = divmod(t, 3600)
    m, s = divmod(reste, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def _nettoyer_ass(texte: str) -> str:
    return texte.replace("\\", "/").replace("{", "(").replace("}", ")").replace("\n", " ")


def ecrire_sous_titres(episode: dict, scenes: list[dict], debuts: list[float],
                       durees: list[float], cible: Path) -> None:
    """Fichier .ass : gros texte blanc, contour noir, quelques mots à la fois (style TikTok)."""
    reglages = episode.get("sous_titres", {})
    police = reglages.get("police", "Arial")
    taille = int(reglages.get("taille", 82))
    mots_par_ligne = max(1, int(reglages.get("mots_par_ligne", 4)))
    majuscules = bool(reglages.get("majuscules", False))

    entete = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {LARGEUR}
PlayResY: {HAUTEUR}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: TikTok,{police},{taille},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,7,2,2,80,80,560,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    evenements = []
    for scene, debut, duree in zip(scenes, debuts, durees):
        dialogues = [d for d in scene.get("dialogues", []) if d.get("texte", "").strip()]
        if not dialogues:
            continue
        # On répartit le temps de parole de la scène selon la longueur des répliques.
        t0, t1 = debut + 0.4, debut + duree - 0.4
        poids = [len(d["texte"]) for d in dialogues]
        t = t0
        for d, p in zip(dialogues, poids):
            fin_replique = t + (t1 - t0) * p / sum(poids)
            mots = d["texte"].split()
            paquets = [" ".join(mots[i:i + mots_par_ligne]) for i in range(0, len(mots), mots_par_ligne)]
            longueur = sum(len(x) for x in paquets)
            tp = t
            for paquet in paquets:
                fin_paquet = tp + (fin_replique - t) * len(paquet) / longueur
                texte = paquet.upper() if majuscules else paquet
                evenements.append(
                    f"Dialogue: 0,{_temps_ass(tp)},{_temps_ass(fin_paquet)},TikTok,,0,0,0,,{_nettoyer_ass(texte)}"
                )
                tp = fin_paquet
            t = fin_replique
    cible.write_text(entete + "\n".join(evenements) + "\n", encoding="utf-8")


def choisir_musique(episode: dict, option_musique: str | None, sans_musique: bool) -> Path | None:
    if sans_musique:
        return None
    if option_musique:
        chemin = Path(option_musique)
        if not chemin.exists():
            chemin = DOSSIER_MUSIQUE / option_musique
        if not chemin.exists():
            erreur(f"Musique introuvable : {option_musique}")
        return chemin
    nom = episode.get("musique", {}).get("fichier")
    if nom:
        chemin = DOSSIER_MUSIQUE / nom
        if chemin.exists():
            return chemin
        print(f"  ⚠️  Musique {chemin} introuvable, je passe à une musique au hasard.")
    candidats = sorted(p for p in DOSSIER_MUSIQUE.glob("*") if p.suffix.lower() in EXTENSIONS_MUSIQUE)
    return random.choice(candidats) if candidats else None


def finaliser(enchaine: Path, sous_titres: Path, musique: Path | None, volume: float,
              duree_totale: float, cible: Path) -> None:
    """Incruste les sous-titres, ajoute la musique, encode pour TikTok."""
    dossier = enchaine.parent  # on travaille dans ce dossier pour éviter les soucis de chemins Windows
    commande = ["ffmpeg", "-y", "-i", enchaine.name]
    if musique:
        fondu = max(duree_totale - 2, 0)
        commande += ["-stream_loop", "-1", "-i", str(musique.resolve())]
        filtres = (f"[0:v]ass={sous_titres.name}[v];"
                   f"[1:a]volume={volume},afade=t=out:st={fondu:.2f}:d=2[m];"
                   f"[0:a][m]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[a]")
        commande += ["-filter_complex", filtres, "-map", "[v]", "-map", "[a]"]
    else:
        commande += ["-vf", f"ass={sous_titres.name}", "-map", "0:v", "-map", "0:a"]
    commande += [
        "-t", f"{duree_totale:.3f}",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-profile:v", "high",
        "-pix_fmt", "yuv420p", "-r", str(IMAGES_PAR_SECONDE),
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart", str(cible.resolve()),
    ]
    lancer(commande, dossier)


def assembler(episode, clips, args, dossier_episode: Path) -> Path | None:
    disponibles = [(scene, clip) for scene, clip in zip(episode["scenes"], clips) if clip]
    manquantes = [i for i, c in enumerate(clips, start=1) if not c]
    if not disponibles:
        print("\n❌ Aucune scène disponible : rien à assembler.")
        return None
    if manquantes:
        print(f"  ⚠️  Scènes manquantes (ignorées au montage) : {', '.join(map(str, manquantes))}")

    travail = dossier_episode / "travail"
    travail.mkdir(exist_ok=True)

    print("  Mise au format 1080x1920…")
    normalises, durees = [], []
    for k, (_, clip) in enumerate(disponibles, start=1):
        cible = travail / f"norm_{k:02d}.mp4"
        durees.append(normaliser_clip(clip, cible))
        normalises.append(cible)

    print("  Enchaînement des scènes avec transitions…")
    enchaine = travail / "enchaine.mp4"
    debuts = enchainer_clips(normalises, durees, args.transition, enchaine)
    duree_totale = sonder(enchaine)[0]

    print("  Sous-titres…")
    sous_titres = travail / "sous_titres.ass"
    ecrire_sous_titres(episode, [s for s, _ in disponibles], debuts, durees, sous_titres)

    musique = choisir_musique(episode, args.musique, args.sans_musique)
    volume = float(episode.get("musique", {}).get("volume", 0.12))
    print(f"  Musique : {musique.name if musique else 'aucune'}")

    print("  Export final…")
    finale = dossier_episode / f"{episode['id']}.mp4"
    finaliser(enchaine, sous_titres, musique, volume, duree_totale, finale)
    return finale


# ---------------------------------------------------------------------------
# 5. Description + hashtags
# ---------------------------------------------------------------------------

def ecrire_description(episode: dict, cible: Path) -> None:
    infos = episode.get("tiktok", {})
    description = infos.get("description") or (
        f"{episode['titre']} 🍓🍌 Qui a raison ? Dis-le en commentaire 👇"
    )
    hashtags = infos.get("hashtags") or ["#fruitdrama", "#drama", "#ia", "#pixar", "#pourtoi", "#fyp"]
    hashtags = [h if h.startswith("#") else f"#{h}" for h in hashtags]
    texte = (
        f"TITRE : {episode['titre']}\n\n"
        f"DESCRIPTION À COLLER DANS TIKTOK :\n{description}\n\n{' '.join(hashtags)}\n\n"
        "Rappel : coche « Contenu généré par IA » dans les options de publication TikTok.\n"
    )
    cible.write_text(texte, encoding="utf-8")


# ---------------------------------------------------------------------------
# Programme principal
# ---------------------------------------------------------------------------

def lire_arguments() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Fabrique une vidéo TikTok « fruit drama » générée par IA.")
    p.add_argument("episode", nargs="?", default="episode.json", help="fichier épisode (défaut : episode.json)")
    p.add_argument("--dry-run", action="store_true", help="affiche seulement les prompts, sans appeler l'API (gratuit)")
    p.add_argument("--modele", default=MODELE_PAR_DEFAUT, choices=MODELES.keys(), help="modèle vidéo à utiliser")
    p.add_argument("--montage-seul", action="store_true", help="n'appelle pas l'API : remonte les clips déjà téléchargés")
    p.add_argument("--forcer", action="store_true", help="régénère même les scènes déjà téléchargées (payant)")
    p.add_argument("--musique", help="fichier musique précis (sinon : au hasard dans le dossier music/)")
    p.add_argument("--sans-musique", action="store_true", help="pas de musique de fond")
    p.add_argument("--transition", type=float, default=0.3, help="durée des fondus entre scènes, en secondes (défaut 0.3)")
    p.add_argument("--oui", action="store_true", help="ne pas demander de confirmation avant de payer")
    return p.parse_args()


def main() -> None:
    args = lire_arguments()
    episode = charger_episode(Path(args.episode))
    modele = MODELES[args.modele]
    prompts = [construire_prompt(episode, s) for s in episode["scenes"]]

    secondes = sum(duree_supportee(modele, s.get("duree", 8)) for s in episode["scenes"])
    cout = secondes * modele["prix_par_seconde"]

    titre(f"Épisode : {episode['titre']} ({len(prompts)} scènes, {secondes} s)")
    print(f"Modèle : {args.modele} — {modele['info']}")
    print(f"Coût estimé : ~{cout:.2f} $ (hors relances), à {modele['prix_par_seconde']:.2f} $/s")

    if args.dry_run:
        for i, (scene, prompt) in enumerate(zip(episode["scenes"], prompts), start=1):
            duree = duree_supportee(modele, scene.get("duree", 8))
            titre(f"PROMPT SCÈNE {i} ({duree} s)")
            print(prompt)
        print("\n(dry-run : aucun appel à l'API, rien n'a été payé)")
        return

    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        erreur("ffmpeg n'est pas installé (ou pas dans le PATH). Voir le README.")

    dossier_episode = DOSSIER_SORTIE / episode["id"]
    dossier_clips = dossier_episode / "clips"
    dossier_clips.mkdir(parents=True, exist_ok=True)
    (dossier_episode / "prompts.txt").write_text(
        "\n\n".join(f"### SCÈNE {i}\n{p}" for i, p in enumerate(prompts, start=1)), encoding="utf-8"
    )

    if args.montage_seul:
        clips = [(dossier_clips / f"scene_{i:02d}.mp4") for i in range(1, len(prompts) + 1)]
        clips = [c if c.exists() else None for c in clips]
    else:
        load_dotenv(DOSSIER_SCRIPT / ".env")
        cle = os.getenv("FAL_KEY", "").strip()
        if not cle or cle == "colle_ta_cle_ici":
            erreur("Clé API manquante : copie .env.example en .env et mets ta clé après FAL_KEY=")

        a_generer = sum(1 for i in range(1, len(prompts) + 1)
                        if args.forcer or not (dossier_clips / f"scene_{i:02d}.mp4").exists())
        if a_generer and not args.oui:
            reponse = input(f"\n{a_generer} scène(s) à générer, environ "
                            f"{cout * a_generer / len(prompts):.2f} $. On y va ? (o/n) ")
            if reponse.strip().lower() not in ("o", "oui", "y", "yes"):
                print("Annulé, rien n'a été payé.")
                return

        titre("Génération des clips")
        clips = generer_toutes_les_scenes(cle, modele, episode, prompts, dossier_clips, args.forcer)

    titre("Montage")
    finale = assembler(episode, clips, args, dossier_episode)

    description = dossier_episode / f"{episode['id']}_tiktok.txt"
    ecrire_description(episode, description)

    titre("Terminé")
    if finale:
        print(f"🎬 Vidéo : {finale}")
    print(f"📝 Description + hashtags : {description}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nInterrompu.")
