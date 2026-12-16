package fr.mespleins.app.ui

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
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CloudDownload
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.automirrored.filled.TrendingDown
import androidx.compose.material.icons.automirrored.filled.TrendingFlat
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import fr.mespleins.app.data.Carburant
import fr.mespleins.app.data.Donnees
import fr.mespleins.app.data.PrixOfficiels
import fr.mespleins.app.data.PrixStation
import fr.mespleins.app.data.SourcePrix
import fr.mespleins.app.data.Station
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@Composable
fun EcranStations(vm: MainViewModel, nav: Nav, d: Donnees) {
    val aujourdHui = LocalDate.now()
    var voitureId by rememberSaveable { mutableStateOf(d.voitureCourante?.id) }
    val v = voitureId?.let { d.voiture(it) } ?: d.voitureCourante
    var carburant by rememberSaveable { mutableStateOf(v?.carburant ?: Carburant.SP95) }
    var litresTexte by rememberSaveable { mutableStateOf("") }
    var actualisation by remember { mutableStateOf(false) }
    val portee = rememberCoroutineScope()

    val pv = v?.let { d.pleinsDe(it.id) } ?: emptyList()
    val tr = remember(pv) { Calculs.troncons(pv) }
    val conso = Calculs.consoRecente(tr, aujourdHui) ?: Calculs.consoMoyenne(tr)
    val litresDefaut = v?.let { Calculs.litresPleinType(it, pv) } ?: 50.0
    val litres = Format.lire(litresTexte) ?: litresDefaut
    val comp = remember(d.stations, d.prix, carburant, litres, conso) {
        Calculs.comparerStations(d.stations, d.prix, carburant, litres, conso, aujourdHui)
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Titre("Comparateur de prix")
        ChoixVoiture(d.voitures, v?.id) { id -> voitureId = id; d.voiture(id ?: 0)?.let { carburant = it.carburant } }
        ChoixPuces(Carburant.entries, { it.court }, { it == carburant }) { carburant = it }

        val m = comp.moinsChere
        Carte(couleur = MaterialTheme.colorScheme.tertiaryContainer) {
            if (m == null) {
                Text("Aucun prix ${carburant.court} noté ces 60 derniers jours.", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onTertiaryContainer)
                Text("Ajoutez vos stations habituelles et notez les prix que vous voyez, ou importez les prix officiels.",
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onTertiaryContainer)
            } else {
                Etiquette("La moins chère, détour compris")
                Text(m.station.nom, style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.onTertiaryContainer)
                Text(Format.prixLitre(m.prix.prix), style = GrosChiffre, color = MaterialTheme.colorScheme.onTertiaryContainer)
                if (comp.offres.size >= 2) {
                    Text("Vous économisez ${Format.euros(comp.economie)} sur un plein de ${Format.nombre(litres, 0)} L par rapport à ${comp.plusChere!!.station.nom}.",
                        style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onTertiaryContainer)
                }
                if (conso == null) Text("Le coût du détour sera compté dès que la conso de la voiture sera connue (2 pleins complets).",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onTertiaryContainer)
            }
        }
        ChampNombre(litresTexte, { litresTexte = it }, "Litres pour un plein (par défaut ${Format.nombre(litresDefaut, 0)} L)", "L")

        comp.offres.forEachIndexed { i, o ->
            Carte(onClick = { nav.station(o.station.id) }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("${i + 1}", style = MaterialTheme.typography.headlineMedium, modifier = Modifier.width(36.dp))
                    Column(Modifier.weight(1f)) {
                        Text(o.station.nom, style = MaterialTheme.typography.titleMedium)
                        Text("Relevé ${Format.ilYA(o.ageJours)}${if (o.prix.source == SourcePrix.OFFICIEL) " • officiel" else ""}" +
                            (if (o.station.detourKm > 0) " • détour ${Format.nombre(o.station.detourKm, 0)} km = ${Format.euros(o.coutDetour)}" else ""),
                            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(Format.prixLitre(o.prix.prix), style = MaterialTheme.typography.titleMedium)
                        Text("plein ${Format.euros(o.coutTotal)}", style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }

        val sansPrix = d.stations.filter { s -> comp.offres.none { it.station.id == s.id } }
        if (sansPrix.isNotEmpty()) {
            Etiquette("Sans prix ${carburant.court} récent")
            sansPrix.forEach { s ->
                Carte(onClick = { nav.station(s.id) }) { Text(s.nom, style = MaterialTheme.typography.titleMedium) }
            }
        }

        GrosBouton("Ajouter une station", Icons.Filled.Add) { nav.stationEdit(0) }
        BoutonSecondaire("Chercher les prix officiels", Icons.Filled.CloudDownload) { nav.vers("officiel") }
        val officielles = d.stations.filter { it.idOfficiel != null }
        if (officielles.isNotEmpty()) {
            BoutonSecondaire(if (actualisation) "Actualisation…" else "Actualiser les prix officiels (${officielles.size})", Icons.Filled.Refresh) {
                if (actualisation) return@BoutonSecondaire
                actualisation = true
                portee.launch {
                    var ok = 0
                    for (s in officielles) {
                        runCatching { PrixOfficiels.parId(s.idOfficiel!!)?.let { PrixOfficiels.importer(vm.depot, it, s); ok++ } }
                    }
                    actualisation = false
                    vm.message(if (ok > 0) "Prix actualisés pour $ok station(s)" else "Impossible de joindre le service (connexion ?)")
                }
            }
        }
        Spacer(Modifier.height(16.dp))
    }
}

@Composable
fun EcranStation(vm: MainViewModel, nav: Nav, d: Donnees, id: Long) {
    val s = d.stations.firstOrNull { it.id == id }
    if (s == null) { Vide(if (d.charge) "Station introuvable." else "Chargement…"); return }
    val prix = d.prix.filter { it.stationId == id }
    var carburant by rememberSaveable { mutableStateOf(prix.firstOrNull()?.carburant ?: d.voitureCourante?.carburant ?: Carburant.SP95) }
    var nouveauPrix by rememberSaveable { mutableStateOf("") }
    var confirmer by remember { mutableStateOf(false) }
    val fmtMois = DateTimeFormatter.ofPattern("dd/MM")
    val couleur = MaterialTheme.colorScheme.primary

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Titre(s.nom)
                listOf(s.adresse, s.ville).filter { it.isNotBlank() }.takeIf { it.isNotEmpty() }?.let {
                    Text(it.joinToString(", "), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (s.detourKm > 0) Text("Détour : ${Format.nombre(s.detourKm, 1)} km", style = MaterialTheme.typography.bodyMedium)
            }
            IconButton(onClick = { nav.stationEdit(s.id) }, modifier = Modifier.size(56.dp)) { Icon(Icons.Filled.Edit, "Modifier") }
        }

        Carte {
            Etiquette("Noter un prix (aujourd'hui)")
            ChoixPuces(Carburant.entries, { it.court }, { it == carburant }) { carburant = it }
            Spacer(Modifier.height(6.dp))
            ChampNombre(nouveauPrix, { nouveauPrix = it }, "Prix au litre ${carburant.court}", "€")
            Spacer(Modifier.height(6.dp))
            val p = Format.lire(nouveauPrix)
            GrosBouton("Enregistrer le prix", Icons.Filled.Check, actif = p != null && p in 0.3..5.0) {
                vm.ajouterPrix(PrixStation(stationId = s.id, carburant = carburant, prix = p!!, jour = LocalDate.now().toEpochDay()))
                nouveauPrix = ""
            }
        }

        val histo = prix.filter { it.carburant == carburant }.sortedBy { it.jour }
        Carte {
            Etiquette("Historique ${carburant.court}")
            if (histo.isEmpty()) Text("Aucun prix noté pour ce carburant.", style = MaterialTheme.typography.bodyMedium)
            else {
                val dernier = histo.last()
                val avant = histo.dropLast(1).lastOrNull()
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(Format.prixLitre(dernier.prix), style = GrosChiffre)
                    Spacer(Modifier.width(10.dp))
                    if (avant != null) {
                        val diff = dernier.prix - avant.prix
                        val (icone, txt, coul) = when {
                            diff > 0.0005 -> Triple(Icons.AutoMirrored.Filled.TrendingUp, "+${Format.nombre(diff * 100, 1)} c", MaterialTheme.colorScheme.error)
                            diff < -0.0005 -> Triple(Icons.AutoMirrored.Filled.TrendingDown, "${Format.nombre(diff * 100, 1)} c", MaterialTheme.colorScheme.tertiary)
                            else -> Triple(Icons.AutoMirrored.Filled.TrendingFlat, "stable", MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Icon(icone, null, tint = coul); Spacer(Modifier.width(4.dp)); Text(txt, color = coul, style = MaterialTheme.typography.titleMedium)
                    }
                }
                Text("Relevé le ${Format.date(dernier.jour)}", style = MaterialTheme.typography.bodyMedium)
                if (histo.size >= 2) {
                    Spacer(Modifier.height(8.dp))
                    Courbe(listOf(Serie(histo.map { it.jour.toFloat() to it.prix.toFloat() }, couleur)),
                        { LocalDate.ofEpochDay(it.toLong()).format(fmtMois) }, { Format.nombre(it.toDouble(), 3) }, hauteur = 170.dp)
                    val min = histo.minBy { it.prix }; val max = histo.maxBy { it.prix }
                    Text("Plus bas : ${Format.prixLitre(min.prix)} (${Format.date(min.jour)}) • plus haut : ${Format.prixLitre(max.prix)} (${Format.date(max.jour)})",
                        style = MaterialTheme.typography.bodySmall)
                }
                Spacer(Modifier.height(8.dp))
                histo.reversed().forEachIndexed { i, x ->
                    if (i > 0) HorizontalDivider()
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(Format.date(x.jour), modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                        Text(when (x.source) { SourcePrix.OFFICIEL -> "officiel"; SourcePrix.PLEIN -> "plein"; else -> "noté" },
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.width(10.dp))
                        Text(Format.prixLitre(x.prix), style = MaterialTheme.typography.titleMedium)
                        IconButton(onClick = { vm.supprimerPrix(x) }) { Icon(Icons.Filled.Delete, "Supprimer ce prix") }
                    }
                }
            }
        }
        BoutonSecondaire("Supprimer la station", Icons.Filled.Delete) { confirmer = true }
        Spacer(Modifier.height(16.dp))
    }
    if (confirmer) Confirmation("Supprimer ${s.nom} ?", "Son historique de prix sera effacé. Vos pleins restent (le nom de la station y est conservé).",
        onOui = { confirmer = false; vm.supprimerStation(s); nav.retour() }, onNon = { confirmer = false })
}

@Composable
fun EcranStationEdit(vm: MainViewModel, nav: Nav, d: Donnees, id: Long) {
    val s = d.stations.firstOrNull { it.id == id }
    var nom by rememberSaveable(s?.id) { mutableStateOf(s?.nom ?: "") }
    var adresse by rememberSaveable(s?.id) { mutableStateOf(s?.adresse ?: "") }
    var ville by rememberSaveable(s?.id) { mutableStateOf(s?.ville ?: "") }
    var detour by rememberSaveable(s?.id) { mutableStateOf(s?.detourKm?.takeIf { it > 0 }?.let { Format.nombre(it, 1) } ?: "") }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        OutlinedTextField(nom, { nom = it }, label = { Text("Nom (ex. : Leclerc route de Lyon)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(adresse, { adresse = it }, label = { Text("Adresse (facultatif)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(ville, { ville = it }, label = { Text("Ville (facultatif)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        ChampNombre(detour, { detour = it }, "Détour aller-retour", "km")
        Text("Kilomètres en plus pour aller à cette station par rapport à votre trajet habituel (0 si elle est sur votre route). " +
            "Ils sont convertis en carburant consommé pour savoir si le détour vaut le coup.",
            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        GrosBouton("Enregistrer", Icons.Filled.Check, actif = nom.isNotBlank()) {
            val st = (s ?: Station(nom = "")).copy(nom = nom.trim(), adresse = adresse.trim(), ville = ville.trim(), detourKm = Format.lire(detour) ?: 0.0)
            vm.enregistrerStation(st) { vm.message("Station enregistrée") }
            nav.retour()
        }
    }
}

@Composable
fun EcranPrixOfficiels(vm: MainViewModel, nav: Nav, d: Donnees) {
    var saisie by rememberSaveable { mutableStateOf("") }
    var enCours by remember { mutableStateOf(false) }
    var resultats by remember { mutableStateOf<List<PrixOfficiels.StationOfficielle>?>(null) }
    var erreur by remember { mutableStateOf<String?>(null) }
    val portee = rememberCoroutineScope()

    fun chercher() {
        if (saisie.isBlank() || enCours) return
        enCours = true; erreur = null
        portee.launch {
            runCatching { PrixOfficiels.chercher(saisie) }
                .onSuccess { resultats = it }
                .onFailure { erreur = "Recherche impossible : ${it.message ?: "pas de connexion ?"}" }
            enCours = false
        }
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Carte {
            Text("Données publiques et gratuites de l'État (prix-carburants.gouv.fr). Les stations déclarent leurs prix, " +
                "le fichier est mis à jour en continu (environ toutes les 10 minutes). L'appli ne s'y connecte que quand vous cherchez ou actualisez.",
                style = MaterialTheme.typography.bodyMedium)
        }
        OutlinedTextField(
            saisie, { saisie = it }, label = { Text("Code postal ou ville") }, singleLine = true,
            modifier = Modifier.fillMaxWidth(), textStyle = MaterialTheme.typography.titleMedium,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            keyboardActions = KeyboardActions(onSearch = { chercher() }),
        )
        GrosBouton(if (enCours) "Recherche…" else "Chercher", Icons.Filled.Search, actif = !enCours && saisie.isNotBlank()) { chercher() }
        if (enCours) CircularProgressIndicator(Modifier.align(Alignment.CenterHorizontally))
        erreur?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        resultats?.let { l ->
            if (l.isEmpty()) Vide("Aucune station trouvée.")
            l.forEach { st ->
                val deja = d.stations.firstOrNull { it.idOfficiel == st.id }
                Carte {
                    Text(st.nomPropose, style = MaterialTheme.typography.titleMedium)
                    Text(st.cp, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(4.dp))
                    if (st.prix.isEmpty()) Text("Aucun prix publié.", style = MaterialTheme.typography.bodyMedium)
                    st.prix.forEach { p ->
                        Row { Text(p.carburant.court, Modifier.width(80.dp), style = MaterialTheme.typography.bodyLarge)
                            Text(Format.prixLitre(p.prix), style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                            Text(Format.date(p.jour), style = MaterialTheme.typography.bodySmall) }
                    }
                    Spacer(Modifier.height(6.dp))
                    BoutonSecondaire(if (deja != null) "Mettre à jour « ${deja.nom} »" else "Ajouter à mes stations", if (deja != null) Icons.Filled.Refresh else Icons.Filled.Add) {
                        vm.lancer {
                            PrixOfficiels.importer(vm.depot, st, deja)
                            vm.message(if (deja != null) "Prix mis à jour" else "Station ajoutée : renommez-la si besoin")
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(16.dp))
    }
}
