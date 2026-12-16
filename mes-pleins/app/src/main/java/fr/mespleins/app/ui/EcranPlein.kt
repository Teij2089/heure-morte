package fr.mespleins.app.ui

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import fr.mespleins.app.data.Carburant
import fr.mespleins.app.data.Conduite
import fr.mespleins.app.data.Donnees
import fr.mespleins.app.data.Plein
import fr.mespleins.app.data.TypeTrajet
import fr.mespleins.app.domain.Format
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.UUID

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EcranPlein(vm: MainViewModel, nav: Nav, d: Donnees, id: Long, voitureInitiale: Long) {
    val ctx = LocalContext.current
    val existant = if (id != 0L) d.pleins.firstOrNull { it.id == id } else null
    if (id != 0L && existant == null) { Vide(if (d.charge) "Ce plein n'existe plus." else "Chargement…"); return }

    var initialise by rememberSaveable { mutableStateOf(false) }
    var voitureId by rememberSaveable { mutableStateOf(0L) }
    var jour by rememberSaveable { mutableStateOf(LocalDate.now().toEpochDay()) }
    var km by rememberSaveable { mutableStateOf("") }
    var litres by rememberSaveable { mutableStateOf("") }
    var prix by rememberSaveable { mutableStateOf("") }
    var montant by rememberSaveable { mutableStateOf("") }
    var montantAuto by rememberSaveable { mutableStateOf(true) }
    var stationNom by rememberSaveable { mutableStateOf("") }
    var stationId by rememberSaveable { mutableStateOf<Long?>(null) }
    var carburant by rememberSaveable { mutableStateOf(Carburant.SP95) }
    var complet by rememberSaveable { mutableStateOf(true) }
    var trajets by rememberSaveable { mutableStateOf(setOf<TypeTrajet>()) }
    var conduite by rememberSaveable { mutableStateOf<Conduite?>(null) }
    var charge by rememberSaveable { mutableStateOf(false) }
    var remorque by rememberSaveable { mutableStateOf(false) }
    var note by rememberSaveable { mutableStateOf("") }
    var memoriserPrix by rememberSaveable { mutableStateOf(true) }
    val photos = remember { mutableStateListOf<String>() }
    val nouvelles = remember { mutableStateListOf<String>() }
    var enregistre by remember { mutableStateOf(false) }
    var choixDate by remember { mutableStateOf(false) }
    var confirmer by remember { mutableStateOf(false) }
    var photoEnAttente by rememberSaveable { mutableStateOf<String?>(null) }

    LaunchedEffect(existant, d.voitures) {
        if (initialise || (existant == null && d.voitures.isEmpty())) return@LaunchedEffect
        if (existant != null) {
            voitureId = existant.voitureId; jour = existant.jour
            km = Format.nombre(existant.km, 0).replace(" ", ""); litres = Format.nombre(existant.litres, 2)
            prix = Format.nombre(existant.prixLitre, 3); montant = Format.nombre(existant.montant, 2)
            montantAuto = false; stationNom = existant.stationNom; stationId = existant.stationId
            carburant = existant.carburant; complet = existant.complet; trajets = existant.typesTrajet
            conduite = existant.conduite; charge = existant.charge; remorque = existant.remorque; note = existant.note
            memoriserPrix = false
            photos.addAll(existant.listePhotos)
        } else {
            val v = d.voiture(voitureInitiale) ?: d.voitureCourante
            voitureId = v?.id ?: 0; carburant = v?.carburant ?: Carburant.SP95
        }
        initialise = true
    }

    // Les photos prises puis abandonnées (formulaire quitté sans enregistrer) sont effacées.
    DisposableEffect(Unit) { onDispose { if (!enregistre) vm.depot.supprimerPhotos(nouvelles.toList()) } }

    fun recalcul() {
        if (!montantAuto) return
        val l = Format.lire(litres); val p = Format.lire(prix)
        montant = if (l != null && p != null) Format.nombre(l * p, 2) else ""
    }

    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val nom = photoEnAttente
        if (nom != null) {
            if (ok) { photos += nom; nouvelles += nom } else File(vm.depot.dossierPhotos, nom).delete()
        }
        photoEnAttente = null
    }
    val galerie = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri != null) {
            val nom = "plein-${UUID.randomUUID()}.jpg"
            runCatching {
                ctx.contentResolver.openInputStream(uri)!!.use { i -> File(vm.depot.dossierPhotos, nom).outputStream().use { i.copyTo(it) } }
                photos += nom; nouvelles += nom
            }.onFailure { vm.message("Impossible de lire cette image") }
        }
    }

    val voiture = d.voiture(voitureId)
    val kmV = Format.lire(km); val lV = Format.lire(litres); val pV = Format.lire(prix); val mV = Format.lire(montant)
    val prixFinal = pV ?: if (mV != null && lV != null && lV > 0) mV / lV else null
    val precedent = d.pleinsDe(voitureId).filter { it.id != id && it.jour <= jour }.maxByOrNull { it.km }
    val alerteKm = if (kmV != null && precedent != null && kmV <= precedent.km) "Plus bas que le plein précédent (${Format.km(precedent.km)})" else null
    val valide = voiture != null && kmV != null && kmV > 0 && lV != null && lV > 0 && prixFinal != null && prixFinal > 0

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Etiquette("Voiture")
        ChoixVoiture(d.voitures, voitureId) { nid ->
            voitureId = nid ?: 0
            d.voiture(voitureId)?.let { if (existant == null) carburant = it.carburant }
        }

        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
            SegmentedButton(complet, { complet = true }, SegmentedButtonDefaults.itemShape(0, 2), Modifier.heightIn(min = 60.dp)) {
                Text("Plein complet", style = MaterialTheme.typography.titleMedium)
            }
            SegmentedButton(!complet, { complet = false }, SegmentedButtonDefaults.itemShape(1, 2), Modifier.heightIn(min = 60.dp)) {
                Text("Plein partiel", style = MaterialTheme.typography.titleMedium)
            }
        }
        if (!complet) Text("Partiel : réservoir pas rempli à ras bord. Les litres seront comptés au prochain plein complet.",
            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)

        ChampNombre(km, { km = it }, "Kilométrage au compteur", "km", decimal = false, erreur = alerteKm)
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ChampNombre(litres, { litres = it; recalcul() }, "Litres", "L", Modifier.weight(1f))
            ChampNombre(prix, { prix = it; recalcul() }, "Prix au litre", "€", Modifier.weight(1f))
        }
        ChampNombre(montant, { montant = it; montantAuto = it.isBlank() }, "Montant payé", "€")
        if (pV == null && prixFinal != null) Text("Prix au litre calculé : ${Format.prixLitre(prixFinal)}", style = MaterialTheme.typography.bodyMedium)

        Etiquette("Carburant")
        ChoixPuces(Carburant.entries, { it.court }, { it == carburant }) { carburant = it }

        Etiquette("Station")
        OutlinedTextField(
            value = stationNom, onValueChange = { stationNom = it; stationId = null },
            label = { Text("Nom de la station") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
            textStyle = MaterialTheme.typography.titleMedium,
        )
        val frequentes = remember(d.pleins, d.stations) {
            val usage = d.pleins.groupingBy { it.stationId }.eachCount()
            d.stations.sortedByDescending { usage[it.id] ?: 0 }.take(8)
        }
        if (frequentes.isNotEmpty()) {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                frequentes.forEach { s ->
                    androidx.compose.material3.FilterChip(
                        selected = stationId == s.id, onClick = { stationId = s.id; stationNom = s.nom },
                        label = { Text(s.nom) }, modifier = Modifier.height(44.dp),
                    )
                }
            }
        }

        Carte {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.clickable { choixDate = true }.fillMaxWidth()) {
                Icon(Icons.Filled.CalendarMonth, null)
                Spacer(Modifier.size(10.dp))
                Text(Format.dateLongue(jour), style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                Text("Changer", color = MaterialTheme.colorScheme.primary)
            }
        }

        Etiquette("Photos (ticket, compteur)")
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.horizontalScroll(rememberScrollState())) {
            FilledIconButton(onClick = {
                val nom = "plein-${UUID.randomUUID()}.jpg"
                val f = File(vm.depot.dossierPhotos, nom)
                photoEnAttente = nom
                camera.launch(FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", f))
            }, modifier = Modifier.size(72.dp), shape = RoundedCornerShape(16.dp)) { Icon(Icons.Filled.PhotoCamera, "Prendre une photo", Modifier.size(32.dp)) }
            FilledIconButton(onClick = { galerie.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                modifier = Modifier.size(72.dp), shape = RoundedCornerShape(16.dp),
                colors = IconButtonDefaults.filledIconButtonColors(containerColor = MaterialTheme.colorScheme.secondaryContainer, contentColor = MaterialTheme.colorScheme.onSecondaryContainer),
            ) { Icon(Icons.Filled.PhotoLibrary, "Choisir dans la galerie", Modifier.size(32.dp)) }
            photos.forEach { nom ->
                Box {
                    Miniature(File(vm.depot.dossierPhotos, nom), 72.dp, Modifier.clickable { nav.photo(nom) })
                    Icon(Icons.Filled.Close, "Retirer", Modifier.align(Alignment.TopEnd).size(22.dp).clickable { photos.remove(nom) },
                        tint = MaterialTheme.colorScheme.error)
                }
            }
        }

        Etiquette("Trajets faits avec le plein précédent")
        ChoixPuces(TypeTrajet.entries, { it.libelle }, { it in trajets }) { t -> trajets = if (t in trajets) trajets - t else trajets + t }
        Etiquette("Conduite")
        ChoixPuces(Conduite.entries, { it.libelle }, { it == conduite }) { c -> conduite = if (conduite == c) null else c }
        LigneInterrupteur("Voiture chargée", charge) { charge = it }
        LigneInterrupteur("Avec remorque", remorque) { remorque = it }
        OutlinedTextField(note, { note = it }, label = { Text("Note libre") }, modifier = Modifier.fillMaxWidth(), minLines = 2)

        if (stationNom.isNotBlank() || stationId != null) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.clickable { memoriserPrix = !memoriserPrix }) {
                Checkbox(memoriserPrix, { memoriserPrix = it })
                Text("Ajouter ce prix à l'historique de la station", style = MaterialTheme.typography.bodyLarge)
            }
        }

        GrosBouton(if (existant == null) "Enregistrer le plein" else "Enregistrer les modifications", Icons.Filled.Check, actif = valide) {
            val p = Plein(
                id = existant?.id ?: 0, voitureId = voitureId, jour = jour, km = kmV!!, litres = lV!!, prixLitre = prixFinal!!,
                montant = mV ?: (lV * prixFinal), stationId = stationId, stationNom = stationNom.trim(), carburant = carburant,
                complet = complet, trajets = trajets.joinToString(",") { it.name }, conduite = conduite, charge = charge,
                remorque = remorque, note = note.trim(), photos = photos.joinToString("|"),
            )
            existant?.listePhotos?.filter { it !in photos }?.let { vm.depot.supprimerPhotos(it) }
            enregistre = true
            vm.enregistrerPlein(p, memoriserPrix)
            nav.retour()
        }
        if (!valide) Text("Remplissez au moins le kilométrage, les litres et le prix (ou le montant).",
            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (existant != null) {
            BoutonSecondaire("Supprimer ce plein", Icons.Filled.Delete) { confirmer = true }
        }
        Spacer(Modifier.height(24.dp))
    }

    if (choixDate) {
        val etat = rememberDatePickerState(initialSelectedDateMillis = LocalDate.ofEpochDay(jour).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli())
        DatePickerDialog(
            onDismissRequest = { choixDate = false },
            confirmButton = {
                TextButton(onClick = {
                    etat.selectedDateMillis?.let { jour = Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toEpochDay() }
                    choixDate = false
                }) { Text("OK") }
            },
            dismissButton = { TextButton(onClick = { choixDate = false }) { Text("Annuler") } },
        ) { DatePicker(etat) }
    }
    if (confirmer && existant != null) {
        Confirmation("Supprimer ce plein ?", "Le plein du ${Format.date(existant.jour)} et ses photos seront effacés.",
            onOui = { confirmer = false; enregistre = true; vm.supprimerPlein(existant); nav.retour() }, onNon = { confirmer = false })
    }
}

@Composable
fun LigneInterrupteur(texte: String, valeur: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = 52.dp).clickable { onChange(!valeur) }, verticalAlignment = Alignment.CenterVertically) {
        Text(texte, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
        Switch(valeur, onChange)
    }
}

@Composable
fun EcranPhoto(vm: MainViewModel, nom: String) {
    val f = File(vm.depot.dossierPhotos, nom)
    var img by remember(nom) { mutableStateOf<androidx.compose.ui.graphics.ImageBitmap?>(null) }
    LaunchedEffect(nom) {
        img = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { chargerImage(f, 2000) }?.asImageBitmap()
    }
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        img?.let { androidx.compose.foundation.Image(it, "Photo", Modifier.fillMaxSize()) } ?: Text("Chargement…")
    }
}
