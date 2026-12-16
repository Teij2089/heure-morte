package fr.mespleins.app.ui

import androidx.compose.foundation.border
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import fr.mespleins.app.data.Carburant
import fr.mespleins.app.data.Donnees
import fr.mespleins.app.data.Voiture
import fr.mespleins.app.domain.Format

private val palette = listOf(
    0xFF1E5AA8, 0xFFC62828, 0xFFEF6C00, 0xFF455A64, 0xFF2E7D32, 0xFF6A1B9A, 0xFFF9A825, 0xFF00838F, 0xFF212121, 0xFF8D6E63,
).map { it.toInt() }

@Composable
fun EcranVoitures(vm: MainViewModel, nav: Nav, d: Donnees) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        d.voitures.forEach { v ->
            val nb = d.pleinsDe(v.id).size
            Carte(onClick = { nav.voiture(v.id) }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    PastilleCouleur(v.couleur, 22.dp)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(v.nom, style = MaterialTheme.typography.titleMedium)
                        Text("${v.carburant.libelle} • réservoir ${Format.nombre(v.reservoirL, 0)} L • $nb plein(s)",
                            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
        if (d.voitures.isEmpty()) Vide("Aucune voiture.")
        GrosBouton("Ajouter une voiture", Icons.Filled.Add) { nav.voiture(0) }
    }
}

@Composable
fun EcranVoiture(vm: MainViewModel, nav: Nav, d: Donnees, id: Long) {
    val v = d.voitures.firstOrNull { it.id == id }
    if (id != 0L && v == null) { Vide(if (d.charge) "Voiture introuvable." else "Chargement…"); return }
    var nom by rememberSaveable(v?.id) { mutableStateOf(v?.nom ?: "") }
    var modele by rememberSaveable(v?.id) { mutableStateOf(v?.modele ?: "") }
    var carburant by rememberSaveable(v?.id) { mutableStateOf(v?.carburant ?: Carburant.SP95) }
    var reservoir by rememberSaveable(v?.id) { mutableStateOf(v?.reservoirL?.let { Format.nombre(it, 0) } ?: "") }
    var couleur by rememberSaveable(v?.id) { mutableStateOf(v?.couleur ?: palette[d.voitures.size % palette.size]) }
    var notes by rememberSaveable(v?.id) { mutableStateOf(v?.notes ?: "") }
    var confirmer by remember { mutableStateOf(false) }
    val reservoirV = Format.lire(reservoir)

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(nom, { nom = it }, label = { Text("Nom court (ex. : WRX)") }, singleLine = true, modifier = Modifier.fillMaxWidth(), textStyle = MaterialTheme.typography.titleMedium)
        OutlinedTextField(modele, { modele = it }, label = { Text("Modèle, année, motorisation (facultatif)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Etiquette("Carburant habituel")
        ChoixPuces(Carburant.entries, { it.libelle }, { it == carburant }) { carburant = it }
        ChampNombre(reservoir, { reservoir = it }, "Capacité du réservoir", "L", erreur = if (reservoir.isNotBlank() && (reservoirV == null || reservoirV <= 0)) "Valeur invalide" else null)
        Text("Sert à estimer l'autonomie. Elle figure dans le manuel ou sur la fiche technique.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Etiquette("Couleur")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            palette.take(5).forEach { c -> PastilleChoix(c, c == couleur) { couleur = c } }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            palette.drop(5).forEach { c -> PastilleChoix(c, c == couleur) { couleur = c } }
        }
        OutlinedTextField(notes, { notes = it }, label = { Text("Notes (pneus, entretien…)") }, modifier = Modifier.fillMaxWidth(), minLines = 2)
        GrosBouton("Enregistrer", Icons.Filled.Check, actif = nom.isNotBlank() && reservoirV != null && reservoirV > 0) {
            vm.enregistrerVoiture((v ?: Voiture(nom = "")).copy(nom = nom.trim(), modele = modele.trim(), carburant = carburant, reservoirL = reservoirV!!, couleur = couleur, notes = notes.trim()))
            nav.retour()
        }
        if (v != null) BoutonSecondaire("Supprimer cette voiture", Icons.Filled.Delete) { confirmer = true }
        Spacer(Modifier.height(16.dp))
    }
    if (confirmer && v != null) {
        val nb = d.pleinsDe(v.id).size
        Confirmation("Supprimer ${v.nom} ?", "La voiture et ses $nb plein(s), photos comprises, seront définitivement effacés. Pensez à exporter l'historique avant.",
            onOui = { confirmer = false; vm.supprimerVoiture(v); nav.retour() }, onNon = { confirmer = false })
    }
}

@Composable
private fun PastilleChoix(c: Int, choisie: Boolean, onClick: () -> Unit) {
    val m = Modifier.size(48.dp).clip(CircleShape).clickable(onClick = onClick)
    androidx.compose.foundation.layout.Box(
        if (choisie) m.border(4.dp, MaterialTheme.colorScheme.onSurface, CircleShape) else m,
        contentAlignment = Alignment.Center,
    ) { PastilleCouleur(c, 40.dp) }
}
