package fr.mespleins.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import fr.mespleins.app.domain.AlerteConso
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format
import java.time.LocalDate

@Composable
fun EcranAujourdhui(vm: MainViewModel, nav: Nav, d: Donnees) {
    val aujourdHui = LocalDate.now()
    val v = d.voitureCourante
    var releve by remember { mutableStateOf(false) }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text(Format.dateLongue(aujourdHui.toEpochDay()), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (d.voitures.isEmpty()) {
            if (d.charge) {
                Vide("Aucune voiture pour l'instant.")
                GrosBouton("Ajouter une voiture", Icons.Filled.Add) { nav.voiture(0) }
            }
            return@Column
        }
        ChoixVoiture(d.voitures, v?.id) { id -> vm.reglages { it.copy(voitureCourante = id ?: 0) } }
        GrosBouton("Nouveau plein", Icons.Filled.Add) { nav.plein(0, v?.id ?: 0) }
        if (v == null) return@Column

        val pv = d.pleinsDe(v.id)
        val tr = remember(pv) { Calculs.troncons(pv) }
        val alerte = remember(tr) { Calculs.alerteConso(tr) }
        alerte?.let { CarteAlerte(it) }

        // Autonomie
        val auto = remember(v, pv) { Calculs.autonomie(v, pv, aujourdHui) }
        Carte {
            Etiquette("Autonomie estimée")
            if (auto == null) {
                Text("Disponible après 2 pleins complets.", style = MaterialTheme.typography.bodyLarge)
            } else {
                Valeur("≈ ${Format.km(auto.kmRestants)}")
                Spacer(Modifier.height(6.dp))
                Jauge(auto.pourcentage.toFloat(), if (auto.kmRestants < d.reglages.seuilAutonomieKm) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary)
                Spacer(Modifier.height(6.dp))
                Text(
                    "≈ ${Format.nombre(auto.litresRestants, 0)} L sur ${Format.nombre(v.reservoirL, 0)} L • " +
                        (if (auto.viaReleve) "d'après votre relevé du compteur" else "≈ ${Format.km(auto.kmDepuisPlein)} roulés depuis le plein (selon votre rythme)"),
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                TextButton(onClick = { releve = true }) {
                    Icon(Icons.Filled.Speed, null); Spacer(Modifier.width(6.dp)); Text("Noter le compteur actuel")
                }
            }
        }

        // Conso
        val recente = remember(tr) { Calculs.consoRecente(tr, aujourdHui) }
        val globale = remember(tr) { Calculs.consoMoyenne(tr) }
        Carte {
            Etiquette("Consommation réelle")
            Row(verticalAlignment = Alignment.Bottom) {
                Valeur(Format.conso(recente ?: globale))
                Text(" km", style = MaterialTheme.typography.titleMedium)
            }
            Text(
                if (recente != null) "Moyenne des 3 derniers mois • depuis le début : ${Format.conso(globale)}"
                else if (globale != null) "Moyenne depuis le début (aucun plein ces 3 derniers mois)"
                else "Il faut 2 pleins complets pour calculer la conso.",
                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Calculs.coutAuKm(tr)?.let { Text("Coût carburant : ${Format.centimesKm(it)}", style = MaterialTheme.typography.bodyLarge) }
        }

        // Dernier plein
        val dernier = pv.maxWithOrNull(compareBy({ it.jour }, { it.km }))
        Carte(onClick = dernier?.let { { nav.plein(it.id) } }) {
            Etiquette("Dernier plein")
            if (dernier == null) Text("Aucun plein noté pour ${v.nom}.", style = MaterialTheme.typography.bodyLarge)
            else {
                Text("${Format.euros(dernier.montant)} • ${Format.litres(dernier.litres)}", style = MaterialTheme.typography.titleLarge)
                Text("${Format.prixLitre(dernier.prixLitre)} • ${dernier.carburant.court} • ${if (dernier.complet) "complet" else "partiel"}", style = MaterialTheme.typography.bodyLarge)
                Text("${Format.date(dernier.jour)} (${Format.ilYA(aujourdHui.toEpochDay() - dernier.jour)})" +
                    (if (dernier.stationNom.isNotBlank()) " • ${dernier.stationNom}" else ""),
                    style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        // Budget
        val depense = Calculs.depenseMois(d.pleins, aujourdHui)
        val budget = d.reglages.budgetMensuel
        Carte(onClick = { nav.vers("reglages") }) {
            Etiquette("Budget carburant de ${Format.mois(java.time.YearMonth.from(aujourdHui)).lowercase()} (toutes voitures)")
            if (budget > 0) {
                val reste = budget - depense
                Valeur(if (reste >= 0) "Il te reste ${Format.eurosRond(reste)}" else "Dépassé de ${Format.eurosRond(-reste)}",
                    style = MaterialTheme.typography.headlineMedium,
                    couleur = if (reste >= 0) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.error)
                Spacer(Modifier.height(6.dp))
                Jauge((depense / budget).toFloat(), if (reste >= 0) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.error)
                Text("${Format.euros(depense)} dépensés sur ${Format.eurosRond(budget)}", style = MaterialTheme.typography.bodyMedium)
            } else {
                Valeur(Format.euros(depense), style = MaterialTheme.typography.headlineMedium)
                Text("Touchez pour définir un objectif mensuel.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        // Station la moins chère
        val litresPlein = remember(v, pv) { Calculs.litresPleinType(v, pv) }
        val comp = remember(d.stations, d.prix, v, globale) {
            Calculs.comparerStations(d.stations, d.prix, v.carburant, litresPlein, recente ?: globale, aujourdHui)
        }
        Carte(onClick = { nav.onglet("stations") }) {
            Etiquette("Station la moins chère (${v.carburant.court})")
            val m = comp.moinsChere
            if (m == null) Text("Aucun prix noté ces 60 derniers jours. Ajoutez vos stations dans l'onglet Stations.", style = MaterialTheme.typography.bodyLarge)
            else {
                Text(m.station.nom, style = MaterialTheme.typography.titleLarge)
                Text("${Format.prixLitre(m.prix.prix)} • relevé ${Format.ilYA(m.ageJours)}", style = MaterialTheme.typography.bodyLarge)
                if (comp.offres.size >= 2 && comp.economie > 0.005) {
                    Text("Économie sur un plein de ${Format.nombre(litresPlein, 0)} L : ${Format.euros(comp.economie)} par rapport à ${comp.plusChere!!.station.nom}",
                        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.tertiary)
                }
            }
        }
        Spacer(Modifier.height(8.dp))
    }

    if (releve && v != null) {
        val dernierKm = d.pleinsDe(v.id).maxOfOrNull { it.km } ?: 0.0
        DialogueReleve(dernierKm, onOk = { km -> vm.noterReleve(v, km); releve = false }, onAnnuler = { releve = false })
    }
}

@Composable
fun CarteAlerte(a: AlerteConso) {
    Carte(couleur = MaterialTheme.colorScheme.errorContainer) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.Info, null, tint = MaterialTheme.colorScheme.onErrorContainer)
            Spacer(Modifier.width(8.dp))
            Text("Conso plus élevée que d'habitude", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onErrorContainer)
        }
        Spacer(Modifier.height(6.dp))
        val txt = buildString {
            append("Dernier plein : ${Format.conso(a.derniere)} km contre ${Format.conso(a.habituelle)} km d'habitude (+${Format.pourcent(a.hausse)}).")
            if (a.explicationsPossibles.isNotEmpty()) append(" Vous aviez noté : ${a.explicationsPossibles.joinToString(", ")}, ce qui peut suffire à l'expliquer.")
            else append(" Météo froide, pneus, trajets courts, embouteillages ou chargement font souvent varier la conso.")
            if (a.deuxDeSuite) append(" C'est le 2e plein de suite au-dessus de l'habitude : si ça continue, vous pouvez en parler à votre garagiste.")
            else append(" Rien d'inquiétant sur un seul plein : surveillez les prochains.")
        }
        Text(txt, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onErrorContainer)
    }
}

@Composable
fun DialogueReleve(dernierKm: Double, onOk: (Double) -> Unit, onAnnuler: () -> Unit) {
    var texte by rememberSaveable { mutableStateOf("") }
    val km = Format.lire(texte)
    val erreur = if (km != null && km <= dernierKm) "Doit dépasser ${Format.km(dernierKm)} (dernier plein)" else null
    AlertDialog(
        onDismissRequest = onAnnuler,
        title = { Text("Compteur actuel") },
        text = {
            Column {
                Text("Pour une autonomie plus juste, tapez le kilométrage affiché au tableau de bord.")
                Spacer(Modifier.height(8.dp))
                ChampNombre(texte, { texte = it }, "Kilométrage", "km", decimal = false, erreur = erreur)
            }
        },
        confirmButton = { TextButton(onClick = { km?.let(onOk) }, enabled = km != null && erreur == null) { Text("Enregistrer") } },
        dismissButton = { TextButton(onClick = onAnnuler) { Text("Annuler") } },
    )
}
