package fr.mespleins.app.ui

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.FileDownload
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.Restore
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Savings
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.FilledTonalIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import fr.mespleins.app.data.Donnees
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format
import fr.mespleins.app.io.Exports
import fr.mespleins.app.io.Sauvegarde
import kotlinx.coroutines.launch
import java.time.LocalDate

@Composable
fun EcranPlus(nav: Nav) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Titre("Plus")
        EntreeMenu("Mes voitures", "Ajouter, modifier, supprimer", Icons.Filled.DirectionsCar) { nav.vers("voitures") }
        EntreeMenu("Calculateur de trajet", "Litres, coût et partage des frais", Icons.Filled.Route) { nav.vers("trajet") }
        EntreeMenu("Budget et rappels", "Objectif mensuel, alertes, thème", Icons.Filled.Savings) { nav.vers("reglages") }
        EntreeMenu("Export et sauvegarde", "CSV, PDF, sauvegarde dans un fichier", Icons.Filled.Save) { nav.vers("donnees") }
        EntreeMenu("À propos", "Confidentialité, sources de données", Icons.Filled.Info) { nav.vers("apropos") }
    }
}

@Composable
private fun EntreeMenu(titre: String, sous: String, icone: ImageVector, onClick: () -> Unit) {
    Carte(onClick = onClick) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(icone, null, Modifier.size(32.dp), tint = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Text(titre, style = MaterialTheme.typography.titleMedium)
                Text(sous, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null)
        }
    }
}

// ------------------------------------------------------------------ Trajet

@Composable
fun EcranTrajet(d: Donnees) {
    val aujourdHui = LocalDate.now()
    var voitureId by rememberSaveable { mutableStateOf(d.voitureCourante?.id) }
    val v = voitureId?.let { d.voiture(it) }
    val pv = v?.let { d.pleinsDe(it.id) } ?: emptyList()
    val tr = remember(pv) { Calculs.troncons(pv) }
    val consoReelle = Calculs.consoRecente(tr, aujourdHui) ?: Calculs.consoMoyenne(tr)
    val dernierPrix = pv.maxByOrNull { it.jour * 10_000_000 + it.km.toLong() }?.prixLitre

    var distance by rememberSaveable { mutableStateOf("") }
    var allerRetour by rememberSaveable { mutableStateOf(false) }
    var conso by rememberSaveable(voitureId) { mutableStateOf(consoReelle?.let { Format.nombre(it, 1) } ?: "") }
    var prix by rememberSaveable(voitureId) { mutableStateOf(dernierPrix?.let { Format.nombre(it, 3) } ?: "") }
    var peages by rememberSaveable { mutableStateOf("") }
    var personnes by rememberSaveable { mutableStateOf(1) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        ChoixVoiture(d.voitures, voitureId) { voitureId = it }
        ChampNombre(distance, { distance = it }, "Distance", "km")
        LigneInterrupteur("Aller-retour (distance × 2)", allerRetour) { allerRetour = it }
        ChampNombre(conso, { conso = it }, if (consoReelle != null) "Conso (réelle : ${Format.nombre(consoReelle, 1)})" else "Conso", "L/100")
        ChampNombre(prix, { prix = it }, if (dernierPrix != null) "Prix au litre (dernier payé)" else "Prix au litre", "€")
        ChampNombre(peages, { peages = it }, "Péages et parking (facultatif)", "€")
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Personnes à bord (vous compris)", style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
            FilledTonalIconButton(onClick = { if (personnes > 1) personnes-- }, modifier = Modifier.size(56.dp)) { Icon(Icons.Filled.Remove, "Moins") }
            Text("$personnes", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.padding(horizontal = 16.dp))
            FilledTonalIconButton(onClick = { if (personnes < 9) personnes++ }, modifier = Modifier.size(56.dp)) { Icon(Icons.Filled.Add, "Plus") }
        }
        val dV = Format.lire(distance); val cV = Format.lire(conso); val pV = Format.lire(prix)
        if (dV != null && cV != null && pV != null) {
            val r = Calculs.trajet(dV, allerRetour, cV, pV, Format.lire(peages) ?: 0.0, personnes)
            Carte(couleur = MaterialTheme.colorScheme.primaryContainer) {
                Etiquette("Pour ${Format.km(r.distanceTotale)}")
                Text(Format.euros(r.coutTotal), style = GrosChiffre, color = MaterialTheme.colorScheme.onPrimaryContainer)
                Text("${Format.litres(r.litres)} de carburant = ${Format.euros(r.coutCarburant)}", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onPrimaryContainer)
                if (personnes > 1) Text("Soit ${Format.euros(r.parPersonne)} par personne", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.onPrimaryContainer)
                v?.let { if (it.reservoirL > 0) Text("≈ ${Format.nombre(r.litres / it.reservoirL, 1)} réservoir(s)", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onPrimaryContainer) }
            }
        } else Vide("Tapez la distance, la conso et le prix.")
    }
}

// ------------------------------------------------------------------ Réglages

@Composable
fun EcranReglages(vm: MainViewModel, d: Donnees) {
    val r = d.reglages
    var budget by rememberSaveable { mutableStateOf(if (r.budgetMensuel > 0) Format.nombre(r.budgetMensuel, 0) else "") }
    var seuil by rememberSaveable { mutableStateOf(r.seuilAutonomieKm.toString()) }
    var jours by rememberSaveable { mutableStateOf(r.joursSansPlein.toString()) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Carte {
            Etiquette("Objectif de budget carburant mensuel")
            Text("Toutes voitures confondues. Laissez vide pour ne pas avoir d'objectif.", style = MaterialTheme.typography.bodyMedium)
            Spacer(Modifier.height(6.dp))
            ChampNombre(budget, { budget = it; vm.reglages { x -> x.copy(budgetMensuel = Format.lire(it) ?: 0.0) } }, "Budget par mois", "€")
        }
        Carte {
            Etiquette("Rappels")
            LigneInterrupteur("Activer les rappels", r.rappelsActifs) { v -> vm.reglages { it.copy(rappelsActifs = v) } }
            ChampNombre(seuil, { seuil = it; Format.lire(it)?.let { n -> vm.reglages { x -> x.copy(seuilAutonomieKm = n.toInt()) } } },
                "Prévenir quand l'autonomie estimée passe sous", "km", decimal = false)
            Spacer(Modifier.height(6.dp))
            ChampNombre(jours, { jours = it; Format.lire(it)?.let { n -> vm.reglages { x -> x.copy(joursSansPlein = n.toInt().coerceAtLeast(1)) } } },
                "Prévenir si aucun plein noté depuis", "jours", decimal = false)
            Text("Vérification sur le téléphone deux fois par jour, sans connexion. Autorisez les notifications si Android le demande.",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Carte {
            Etiquette("Apparence")
            ChoixPuces(listOf(0, 1, 2), { listOf("Comme le téléphone", "Clair", "Sombre")[it] }, { it == r.theme }) { t -> vm.reglages { it.copy(theme = t) } }
        }
    }
}

// ------------------------------------------------------------------ Données

@Composable
fun EcranDonnees(vm: MainViewModel, d: Donnees) {
    val ctx = LocalContext.current
    val portee = rememberCoroutineScope()
    var voitureId by rememberSaveable { mutableStateOf<Long?>(null) }
    var avecPhotos by rememberSaveable { mutableStateOf(true) }
    var confirmerRestauration by remember { mutableStateOf<Uri?>(null) }
    var occupe by remember { mutableStateOf(false) }

    fun tache(ok: String, bloc: suspend () -> Unit) {
        occupe = true
        portee.launch {
            runCatching { bloc() }.onSuccess { vm.message(ok) }.onFailure { vm.message("Échec : ${it.message}") }
            occupe = false
        }
    }
    val nomVoiture = voitureId?.let { d.voiture(it)?.nom?.replace(Regex("[^A-Za-z0-9]+"), "-") } ?: "toutes"

    val csv = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        uri?.let { tache("Fichier CSV enregistré") { Exports.ecrireCsv(ctx, it, d, voitureId) } }
    }
    val pdf = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { uri ->
        uri?.let { tache("Rapport PDF enregistré") { Exports.ecrirePdf(ctx, it, d, voitureId, vm.depot.dossierPhotos, avecPhotos) } }
    }
    val sauver = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { uri ->
        uri?.let { tache("Sauvegarde terminée") { Sauvegarde.exporter(ctx, vm.depot, it) } }
    }
    val restaurer = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri -> confirmerRestauration = uri }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Carte {
            Etiquette("Exporter l'historique")
            Text("Pratique pour revendre une voiture : preuve des pleins, des kilométrages et de la consommation.", style = MaterialTheme.typography.bodyMedium)
            Spacer(Modifier.height(8.dp))
            ChoixVoiture(d.voitures, voitureId, avecToutes = true) { voitureId = it }
            LigneInterrupteur("Joindre les photos au PDF", avecPhotos) { avecPhotos = it }
            GrosBouton("Exporter en PDF", Icons.Filled.PictureAsPdf, actif = !occupe) { pdf.launch(Exports.nomFichier("mes-pleins-$nomVoiture", "pdf")) }
            Spacer(Modifier.height(8.dp))
            BoutonSecondaire("Exporter en CSV (tableur)", Icons.Filled.FileDownload) { if (!occupe) csv.launch(Exports.nomFichier("mes-pleins-$nomVoiture", "csv")) }
        }
        Carte {
            Etiquette("Sauvegarde complète")
            Text("Un seul fichier .zip avec toutes vos voitures, pleins, stations, prix, réglages et photos. " +
                "Copiez-le sur un ordinateur, un cloud ou envoyez-le-vous par e-mail avant de changer de téléphone.",
                style = MaterialTheme.typography.bodyMedium)
            Spacer(Modifier.height(8.dp))
            GrosBouton("Sauvegarder dans un fichier", Icons.Filled.Save, actif = !occupe) { sauver.launch(Exports.nomFichier("sauvegarde-mes-pleins", "zip")) }
            Spacer(Modifier.height(8.dp))
            BoutonSecondaire("Restaurer depuis un fichier", Icons.Filled.Restore) {
                if (!occupe) restaurer.launch(arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream"))
            }
        }
        if (occupe) Text("Patientez…", style = MaterialTheme.typography.titleMedium)
    }

    confirmerRestauration?.let { uri ->
        Confirmation("Remplacer toutes les données ?", "Les données actuelles du téléphone seront remplacées par celles du fichier. Faites d'abord une sauvegarde si vous avez un doute.",
            bouton = "Restaurer",
            onOui = {
                confirmerRestauration = null
                tache("Données restaurées") { Sauvegarde.restaurer(ctx, vm.depot, uri) }
            },
            onNon = { confirmerRestauration = null })
    }
}

// ------------------------------------------------------------------ À propos

@Composable
fun EcranAPropos() {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Carte {
            Etiquette("Vie privée")
            Text("Toutes vos données restent sur ce téléphone. Aucun compte, aucune publicité, aucun traceur, aucune statistique d'utilisation. " +
                "La sauvegarde automatique Android vers le cloud est désactivée : utilisez « Sauvegarder dans un fichier ».",
                style = MaterialTheme.typography.bodyLarge)
        }
        Carte {
            Etiquette("Prix officiels")
            Text("Source : « Prix des carburants en France – flux instantané », publié par le ministère de l'Économie sur data.economie.gouv.fr " +
                "(site prix-carburants.gouv.fr), Licence Ouverte Etalab. Les stations déclarent leurs changements de prix ; le flux est rafraîchi environ toutes les 10 minutes. " +
                "L'appli s'y connecte uniquement quand vous appuyez sur « Chercher » ou « Actualiser », en envoyant seulement le code postal, la ville ou le numéro de station.",
                style = MaterialTheme.typography.bodyLarge)
        }
        Carte {
            Etiquette("Comment la conso est calculée")
            Text("Entre deux pleins complets : litres mis (pleins partiels intermédiaires compris) ÷ kilomètres parcourus × 100. " +
                "Les moyennes sont pondérées par la distance. L'alerte de conso compare le dernier plein aux 6 précédents et ne pose jamais de diagnostic.",
                style = MaterialTheme.typography.bodyLarge)
        }
        Text("Mes Pleins 1.0", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.fillMaxWidth().clickable { })
    }
}
