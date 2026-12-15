#!/usr/bin/env bash
# Fabrique carnet-recettes/carnet-recettes.zip : code complet + guides.
#   bash carnet-recettes/outils/fabriquer-zip.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/carnet-recettes/carnet-recettes.zip"
TMP="$(mktemp -d)"
D="$TMP/nos-recettes"
mkdir -p "$D/site" "$D/outils" "$D/tests"
cp -r "$ROOT/docs/recettes" "$D/site/recettes"
cp -r "$ROOT/docs/courses" "$D/site/courses"
cat > "$D/site/index.html" <<'HTML'
<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nos applications de famille</title>
<style>body{font-family:system-ui,sans-serif;max-width:480px;margin:40px auto;padding:0 20px;font-size:20px}a{display:block;padding:18px;margin:12px 0;border-radius:14px;background:#fde9cf;color:#2d1f14;text-decoration:none;font-weight:700}</style>
</head><body><h1>Nos applications</h1>
<a href="recettes/">📖 Nos recettes</a><a href="courses/">🛒 Nos courses</a>
</body></html>
HTML
cp "$ROOT/carnet-recettes/GUIDE-INSTALLATION.md" "$ROOT/carnet-recettes/FORMAT-ECHANGE.md" \
   "$ROOT/carnet-recettes/firestore.rules" "$ROOT/carnet-recettes/firebase.json" "$D/"
cp "$ROOT/carnet-recettes/README.md" "$D/LISEZ-MOI.md"
cp "$ROOT/carnet-recettes/outils/"*.{js,py,sh} "$D/outils/"
cp "$ROOT/carnet-recettes/tests/"*.mjs "$D/tests/"
cat > "$D/A-LIRE-EN-PREMIER.txt" <<'TXT'
NOS RECETTES - carnet de recettes de famille
=============================================

1. Lisez GUIDE-INSTALLATION.md (ouvrable avec n'importe quel éditeur de texte).
2. Le dossier "site" contient les deux applications prêtes à publier :
     site/recettes/  -> le carnet de recettes
     site/courses/   -> la liste de courses (mise à jour pour afficher les quantités envoyées)
3. FORMAT-ECHANGE.md décrit comment les deux applications communiquent.
4. firestore.rules : les règles de sécurité à coller dans Firebase (étape 1 du guide).

Dans ce ZIP, les chemins "../docs/recettes" du fichier LISEZ-MOI.md
correspondent au dossier "site/recettes".
TXT
rm -f "$OUT"
(cd "$TMP" && zip -qr "$OUT" nos-recettes -x '*.DS_Store')
rm -rf "$TMP"
echo "ZIP : $OUT ($(du -h "$OUT" | cut -f1))"
