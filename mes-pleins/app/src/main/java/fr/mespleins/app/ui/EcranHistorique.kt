package fr.mespleins.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.unit.dp
import fr.mespleins.app.data.Donnees
import fr.mespleins.app.data.Plein
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format

@Composable
fun EcranHistorique(vm: MainViewModel, nav: Nav, d: Donnees) {
    var requete by rememberSaveable { mutableStateOf("") }
    var filtreVoiture by rememberSaveable { mutableStateOf<Long?>(null) }
    var aSupprimer by remember { mutableStateOf<Plein?>(null) }

    val consoParPlein = remember(d.pleins) {
        d.pleins.groupBy { it.voitureId }.values.flatMap { Calculs.troncons(it) }.associate { it.arrivee.id to it.conso }
    }
    val liste = remember(d.pleins, requete, filtreVoiture) {
        d.pleins.filter { (filtreVoiture == null || it.voitureId == filtreVoiture) && Format.correspond(it, requete) }
    }
    val parMois = remember(liste) { liste.groupBy { Calculs.mois(it.jour) }.toSortedMap(compareByDescending { it }) }

    Box(Modifier.fillMaxSize()) {
        LazyColumn(contentPadding = PaddingValues(16.dp, 16.dp, 16.dp, 96.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                OutlinedTextField(
                    value = requete, onValueChange = { requete = it },
                    leadingIcon = { Icon(Icons.Filled.Search, null) },
                    trailingIcon = { if (requete.isNotEmpty()) IconButton(onClick = { requete = "" }) { Icon(Icons.Filled.Clear, "Effacer") } },
                    placeholder = { Text("Station, mois (« novembre 2026 »)…") },
                    singleLine = true, modifier = Modifier.fillMaxWidth(),
                )
            }
            item { ChoixVoiture(d.voitures, filtreVoiture, avecToutes = true) { filtreVoiture = it } }
            if (liste.isEmpty()) item { Vide(if (d.pleins.isEmpty()) "Aucun plein noté. Touchez « Plein » pour commencer." else "Aucun plein ne correspond.") }
            parMois.forEach { (mois, pleins) ->
                item(key = "m$mois") {
                    Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.Bottom) {
                        Text(Format.mois(mois), style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                        Text("${Format.euros(pleins.sumOf { it.montant })} • ${Format.nombre(pleins.sumOf { it.litres }, 0)} L",
                            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                items(pleins, key = { it.id }) { p ->
                    LignePlein(p, d, consoParPlein[p.id], onClick = { nav.plein(p.id) }, onSupprimer = { aSupprimer = p })
                }
            }
        }
        ExtendedFloatingActionButton(
            onClick = { nav.plein(0, filtreVoiture ?: d.voitureCourante?.id ?: 0) },
            icon = { Icon(Icons.Filled.Add, null) }, text = { Text("Plein", style = MaterialTheme.typography.titleMedium) },
            modifier = Modifier.align(Alignment.BottomEnd).padding(20.dp),
        )
    }

    aSupprimer?.let { p ->
        Confirmation("Supprimer ce plein ?", "Plein du ${Format.date(p.jour)} (${Format.euros(p.montant)}) et ses photos.",
            onOui = { vm.supprimerPlein(p); aSupprimer = null }, onNon = { aSupprimer = null })
    }
}

@Composable
private fun LignePlein(p: Plein, d: Donnees, conso: Double?, onClick: () -> Unit, onSupprimer: () -> Unit) {
    val v = d.voiture(p.voitureId)
    Carte(onClick = onClick) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    PastilleCouleur(v?.couleur ?: 0)
                    Spacer(Modifier.width(6.dp))
                    Text("${Format.date(p.jour)} • ${v?.nom ?: "?"}", style = MaterialTheme.typography.titleMedium)
                }
                Text("${Format.euros(p.montant)} • ${Format.litres(p.litres)} • ${Format.prixLitre(p.prixLitre)}", style = MaterialTheme.typography.bodyLarge)
                val details = listOfNotNull(
                    p.stationNom.takeIf { it.isNotBlank() }, Format.km(p.km), p.carburant.court,
                    if (p.complet) null else "partiel",
                    conso?.let { "${Format.conso(it)} km" },
                ).joinToString(" • ")
                Text(details, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (p.note.isNotBlank() || p.typesTrajet.isNotEmpty()) {
                    Text((p.typesTrajet.map { it.libelle } + listOfNotNull(p.note.takeIf { it.isNotBlank() })).joinToString(" • "),
                        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
                }
            }
            if (p.listePhotos.isNotEmpty()) Icon(Icons.Filled.PhotoCamera, "${p.listePhotos.size} photo(s)", Modifier.size(20.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
            IconButton(onClick = onSupprimer, modifier = Modifier.size(52.dp)) { Icon(Icons.Filled.Delete, "Supprimer") }
        }
    }
}
