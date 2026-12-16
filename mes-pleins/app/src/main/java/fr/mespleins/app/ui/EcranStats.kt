package fr.mespleins.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import fr.mespleins.app.data.Donnees
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter

@Composable
fun EcranStats(nav: Nav, d: Donnees) {
    val aujourdHui = LocalDate.now()
    var choix by rememberSaveable { mutableStateOf<Long?>(d.voitureCourante?.id) }
    val v = choix?.let { d.voiture(it) }
    val pleins = if (v == null) d.pleins else d.pleinsDe(v.id)
    val tr = remember(pleins) { if (v == null) emptyList() else Calculs.troncons(pleins) }
    val primaire = MaterialTheme.colorScheme.primary
    val secondaire = MaterialTheme.colorScheme.secondary
    val tertiaire = MaterialTheme.colorScheme.tertiary
    val fmtMois = DateTimeFormatter.ofPattern("MM/yy")

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Titre("Statistiques")
        ChoixVoiture(d.voitures, choix, avecToutes = true) { choix = it }

        // Résumé
        Carte {
            Etiquette(if (v == null) "Toutes les voitures" else v.nom)
            if (v != null) {
                LigneStat("Conso moyenne réelle", "${Format.conso(Calculs.consoMoyenne(tr))} km")
                LigneStat("Conso des 3 derniers mois", "${Format.conso(Calculs.consoRecente(tr, aujourdHui))} km")
                LigneStat("Coût carburant au km", Format.centimesKm(Calculs.coutAuKm(tr)))
                LigneStat("Distance mesurée", Format.km(tr.sumOf { it.distance }))
            }
            LigneStat("Dépensé ce mois-ci", Format.euros(pleins.filter { Calculs.mois(it.jour) == YearMonth.from(aujourdHui) }.sumOf { it.montant }))
            LigneStat("Moyenne mensuelle (3 derniers mois)", Format.euros(Calculs.moyenneMensuelle3Mois(pleins, aujourdHui)))
            LigneStat("Total depuis le début", Format.euros(Calculs.total(pleins)), gras = true)
            LigneStat("Nombre de pleins", pleins.size.toString())
        }

        // Courbe de conso
        if (v != null) {
            Carte {
                Etiquette("Évolution de la consommation (L/100 km)")
                val courbe = remember(tr) { Calculs.courbeConso(tr) }
                if (courbe.size < 2) Text("Il faut au moins 3 pleins complets pour tracer une courbe.", style = MaterialTheme.typography.bodyMedium)
                else {
                    Courbe(
                        listOf(
                            Serie(courbe.map { it.jour.toFloat() to it.valeur.toFloat() }, primaire),
                            Serie(courbe.map { it.jour.toFloat() to it.moyenne3Mois.toFloat() }, secondaire, pointilles = true, avecPoints = false),
                        ),
                        etiquetteX = { LocalDate.ofEpochDay(it.toLong()).format(fmtMois) },
                        etiquetteY = { Format.nombre(it.toDouble(), 1) },
                    )
                    Legende("Chaque plein" to primaire, "Moyenne 3 mois" to secondaire)
                }
            }
        }

        // Dépenses par mois
        Carte {
            Etiquette("Dépenses par mois (12 derniers mois)")
            val mois = remember(pleins) { Calculs.depensesMoisContinus(pleins, YearMonth.from(aujourdHui), 12) }
            val moy3 = Calculs.moyenneMensuelle3Mois(pleins, aujourdHui)
            if (mois.all { it.second == 0.0 }) Text("Pas encore de dépenses.", style = MaterialTheme.typography.bodyMedium)
            else {
                val budget = if (v == null && d.reglages.budgetMensuel > 0) d.reglages.budgetMensuel else null
                Barres(
                    mois.map { Format.moisCourt(it.first) to it.second.toFloat() }, primaire,
                    etiquetteY = { Format.nombre(it.toDouble(), 0) + "€" },
                    ligne = (budget ?: moy3.takeIf { it > 0 })?.toFloat(), couleurLigne = if (budget != null) tertiaire else secondaire,
                )
                Legende("Dépenses" to primaire, (if (budget != null) "Objectif mensuel" else "Moyenne 3 mois") to (if (budget != null) tertiaire else secondaire))
            }
        }

        // Prix au litre payé
        if (v != null && pleins.size >= 2) {
            Carte {
                Etiquette("Prix payé au litre")
                val pts = pleins.sortedBy { it.jour }.map { it.jour.toFloat() to it.prixLitre.toFloat() }
                Courbe(listOf(Serie(pts, tertiaire)), { LocalDate.ofEpochDay(it.toLong()).format(fmtMois) }, { Format.nombre(it.toDouble(), 2) }, hauteur = 160.dp)
            }
        }

        // Par an
        val parAn = remember(pleins) { Calculs.depensesParAn(pleins) }
        if (parAn.isNotEmpty()) {
            Carte {
                Etiquette("Budget carburant par an")
                parAn.entries.reversed().forEach { (an, total) -> LigneStat(an.toString(), Format.euros(total)) }
            }
        }

        // Par type de trajet
        if (v != null) {
            val parType = remember(tr) { Calculs.statsParTrajet(tr) }
            Carte {
                Etiquette("Conso par type de trajet")
                if (parType.isEmpty()) Text("Notez le type de trajets à chaque plein (ville, autoroute, montagne…) pour voir la différence.", style = MaterialTheme.typography.bodyMedium)
                else {
                    val max = parType.maxOf { it.conso }
                    parType.sortedBy { it.conso }.forEach { s ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(s.type.libelle, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.width(110.dp))
                            Column(Modifier.weight(1f)) { Jauge((s.conso / max).toFloat(), secondaire) }
                            Spacer(Modifier.width(8.dp))
                            Text("${Format.nombre(s.conso, 1)}", style = MaterialTheme.typography.titleMedium)
                        }
                        Text("${s.nbTroncons} plein(s), ${Format.km(s.distance)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(Modifier.height(6.dp))
                    }
                    Text("Un plein noté « ville + autoroute » compte dans les deux catégories.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }

        // Classement
        val classement = remember(d.voitures, d.pleins) { Calculs.classement(d.voitures, d.pleins) }
        Carte {
            Etiquette("Classement : de la plus économe à la plus gourmande")
            classement.forEachIndexed { i, c ->
                if (i > 0) HorizontalDivider(Modifier.padding(vertical = 8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(if (c.coutKm != null) "${i + 1}" else "–", style = GrosChiffre.copy(fontSize = MaterialTheme.typography.headlineMedium.fontSize), modifier = Modifier.width(40.dp))
                    PastilleCouleur(c.voiture.couleur)
                    Spacer(Modifier.width(8.dp))
                    Column(Modifier.weight(1f)) {
                        Text(c.voiture.nom, style = MaterialTheme.typography.titleMedium)
                        Text(
                            if (c.coutKm == null) "Pas assez de pleins complets" else "${Format.conso(c.conso)} km • ${Format.km(c.distance)} mesurés • ${Format.eurosRond(c.total)} au total",
                            style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Text(Format.centimesKm(c.coutKm), style = MaterialTheme.typography.titleMedium)
                }
            }
        }
        Spacer(Modifier.height(8.dp))
    }
}

@Composable
fun LigneStat(libelle: String, valeur: String, gras: Boolean = false) {
    Row(Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
        Text(libelle, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
        Text(valeur, style = MaterialTheme.typography.bodyLarge, fontWeight = if (gras) FontWeight.Bold else FontWeight.SemiBold)
    }
}
