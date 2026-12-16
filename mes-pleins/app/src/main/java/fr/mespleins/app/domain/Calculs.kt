package fr.mespleins.app.domain

import fr.mespleins.app.data.Carburant
import fr.mespleins.app.data.Conduite
import fr.mespleins.app.data.Plein
import fr.mespleins.app.data.PrixStation
import fr.mespleins.app.data.Station
import fr.mespleins.app.data.TypeTrajet
import fr.mespleins.app.data.Voiture
import java.time.LocalDate
import java.time.YearMonth
import kotlin.math.max
import kotlin.math.min

/**
 * Portion parcourue entre deux pleins complets.
 * [pleins] contient tous les pleins faits après le plein complet de départ,
 * pleins partiels intermédiaires compris, jusqu'au plein complet d'arrivée inclus.
 * Les litres de tous ces pleins ont été consommés sur la distance.
 */
data class Troncon(
    val depart: Plein,
    val arrivee: Plein,
    val pleins: List<Plein>,
) {
    val distance: Double = arrivee.km - depart.km
    val litres: Double = pleins.sumOf { it.litres }
    val cout: Double = pleins.sumOf { it.montant }
    val conso: Double = litres / distance * 100.0
    val jour: Long = arrivee.jour
    val trajets: Set<TypeTrajet> = pleins.flatMap { it.typesTrajet }.toSet()
    val sportive: Boolean = pleins.any { it.conduite == Conduite.SPORTIVE }
    val charge: Boolean = pleins.any { it.charge }
    val remorque: Boolean = pleins.any { it.remorque }
    val contientPartiel: Boolean = pleins.any { !it.complet }
}

data class PointCourbe(val jour: Long, val valeur: Double, val moyenne3Mois: Double)

data class EstimationAutonomie(
    val litresRestants: Double,
    val kmRestants: Double,
    val pourcentage: Double,
    val kmDepuisPlein: Double,
    val viaReleve: Boolean,
    val consoUtilisee: Double,
)

data class AlerteConso(
    val derniere: Double,
    val habituelle: Double,
    val hausse: Double,
    val deuxDeSuite: Boolean,
    val explicationsPossibles: List<String>,
)

data class StatTrajet(val type: TypeTrajet, val conso: Double, val distance: Double, val nbTroncons: Int)

data class ClassementVoiture(
    val voiture: Voiture,
    val coutKm: Double?,
    val conso: Double?,
    val total: Double,
    val distance: Double,
)

data class OffreStation(
    val station: Station,
    val prix: PrixStation,
    val ageJours: Long,
    val coutPlein: Double,
    val coutDetour: Double,
) {
    val coutTotal: Double get() = coutPlein + coutDetour
}

data class ComparaisonStations(
    val offres: List<OffreStation>,
    val litresPlein: Double,
) {
    val moinsChere: OffreStation? get() = offres.firstOrNull()
    val plusChere: OffreStation? get() = offres.lastOrNull()
    val economie: Double get() = if (offres.size < 2) 0.0 else offres.last().coutTotal - offres.first().coutTotal
}

data class ResultatTrajet(
    val distanceTotale: Double,
    val litres: Double,
    val coutCarburant: Double,
    val coutTotal: Double,
    val parPersonne: Double,
)

object Calculs {

    /** Tri chronologique fiable : d'abord le kilométrage, puis la date. */
    fun trier(pleins: List<Plein>): List<Plein> =
        pleins.sortedWith(compareBy<Plein>({ it.km }, { it.jour }, { it.id }))

    /**
     * Découpe les pleins d'une voiture en tronçons entre deux pleins complets.
     * Les pleins partiels avant le premier plein complet sont ignorés (on ne sait
     * pas ce qu'il y avait dans le réservoir).
     */
    fun troncons(pleinsVoiture: List<Plein>): List<Troncon> {
        val tri = trier(pleinsVoiture)
        val res = mutableListOf<Troncon>()
        var dernierComplet = -1
        for (i in tri.indices) {
            if (!tri[i].complet) continue
            if (dernierComplet >= 0) {
                val dist = tri[i].km - tri[dernierComplet].km
                if (dist > 0.5) {
                    res += Troncon(tri[dernierComplet], tri[i], tri.subList(dernierComplet + 1, i + 1).toList())
                }
            }
            dernierComplet = i
        }
        return res
    }

    /** Moyenne pondérée par la distance (et non moyenne des moyennes). */
    fun consoMoyenne(troncons: List<Troncon>): Double? {
        val d = troncons.sumOf { it.distance }
        if (d <= 0) return null
        return troncons.sumOf { it.litres } / d * 100.0
    }

    fun consoRecente(troncons: List<Troncon>, aujourdHui: LocalDate, jours: Long = 91): Double? =
        consoMoyenne(troncons.filter { it.jour > aujourdHui.toEpochDay() - jours })

    /** Coût au kilomètre (carburant uniquement), mesuré entre pleins complets. */
    fun coutAuKm(troncons: List<Troncon>): Double? {
        val d = troncons.sumOf { it.distance }
        if (d <= 0) return null
        return troncons.sumOf { it.cout } / d
    }

    /** Courbe de conso par tronçon, avec moyenne glissante sur les 3 derniers mois. */
    fun courbeConso(troncons: List<Troncon>): List<PointCourbe> {
        val tri = troncons.sortedBy { it.jour }
        return tri.map { t ->
            val fenetre = tri.filter { it.jour <= t.jour && it.jour > t.jour - 91 }
            PointCourbe(t.jour, t.conso, consoMoyenne(fenetre) ?: t.conso)
        }
    }

    fun mois(jour: Long): YearMonth = YearMonth.from(LocalDate.ofEpochDay(jour))

    fun depensesParMois(pleins: List<Plein>): Map<YearMonth, Double> =
        pleins.groupBy { mois(it.jour) }.mapValues { (_, l) -> l.sumOf { it.montant } }.toSortedMap()

    /** Dépenses mensuelles sur une plage continue de mois (les mois sans plein valent 0). */
    fun depensesMoisContinus(pleins: List<Plein>, dernierMois: YearMonth, nbMois: Int): List<Pair<YearMonth, Double>> {
        val parMois = depensesParMois(pleins)
        return (nbMois - 1 downTo 0).map { k ->
            val m = dernierMois.minusMonths(k.toLong())
            m to (parMois[m] ?: 0.0)
        }
    }

    fun depensesParAn(pleins: List<Plein>): Map<Int, Double> =
        pleins.groupBy { LocalDate.ofEpochDay(it.jour).year }.mapValues { (_, l) -> l.sumOf { it.montant } }.toSortedMap()

    fun total(pleins: List<Plein>): Double = pleins.sumOf { it.montant }

    /** Moyenne mensuelle des dépenses sur les 3 derniers mois complets + le mois en cours au prorata exclu. */
    fun moyenneMensuelle3Mois(pleins: List<Plein>, aujourdHui: LocalDate): Double {
        val ce = YearMonth.from(aujourdHui)
        val parMois = depensesParMois(pleins)
        return (1..3).sumOf { parMois[ce.minusMonths(it.toLong())] ?: 0.0 } / 3.0
    }

    /** Kilomètres parcourus par jour en moyenne, d'après les pleins (au moins 7 jours d'écart). */
    fun kmParJour(pleinsVoiture: List<Plein>): Double? {
        if (pleinsVoiture.size < 2) return null
        val tri = trier(pleinsVoiture)
        val jours = tri.last().jour - tri.first().jour
        if (jours < 7) return null
        return max(0.0, (tri.last().km - tri.first().km) / jours)
    }

    /**
     * Estime ce qu'il reste dans le réservoir aujourd'hui.
     * Part du dernier plein complet (réservoir plein), retire la conso moyenne
     * pour les km parcourus et ajoute les pleins partiels suivants.
     */
    fun autonomie(voiture: Voiture, pleinsVoiture: List<Plein>, aujourdHui: LocalDate): EstimationAutonomie? {
        val tr = troncons(pleinsVoiture)
        val conso = consoRecente(tr, aujourdHui) ?: consoMoyenne(tr) ?: return null
        if (conso <= 0 || voiture.reservoirL <= 0) return null
        val tri = trier(pleinsVoiture)
        val idx = tri.indexOfLast { it.complet }
        if (idx < 0) return null
        var niveau = voiture.reservoirL
        var kmPrec = tri[idx].km
        for (p in tri.subList(idx + 1, tri.size)) {
            niveau = max(0.0, niveau - (p.km - kmPrec) * conso / 100.0)
            niveau = min(voiture.reservoirL, niveau + p.litres)
            kmPrec = p.km
        }
        val dernier = tri.last()
        val rythme = kmParJour(pleinsVoiture) ?: 0.0
        val aujourd = aujourdHui.toEpochDay()
        val viaReleve = voiture.releveKm > dernier.km && voiture.releveJour >= dernier.jour
        val kmDepuis = if (viaReleve) {
            (voiture.releveKm - dernier.km) + rythme * max(0L, aujourd - voiture.releveJour)
        } else {
            rythme * max(0L, aujourd - dernier.jour)
        }
        val restant = max(0.0, niveau - kmDepuis * conso / 100.0)
        return EstimationAutonomie(
            litresRestants = restant,
            kmRestants = restant / conso * 100.0,
            pourcentage = restant / voiture.reservoirL,
            kmDepuisPlein = kmDepuis,
            viaReleve = viaReleve,
            consoUtilisee = conso,
        )
    }

    /**
     * Signale une hausse nette de la conso sur le dernier tronçon par rapport aux précédents.
     * Ne pose aucun diagnostic : liste seulement des explications courantes notées par l'utilisateur.
     */
    fun alerteConso(troncons: List<Troncon>, seuil: Double = 0.15): AlerteConso? {
        val tri = troncons.sortedBy { it.arrivee.km }
        if (tri.size < 4) return null
        val dernier = tri.last()
        if (dernier.distance < 80) return null
        val avant = tri.dropLast(1).takeLast(6)
        val habituelle = consoMoyenne(avant) ?: return null
        val hausse = dernier.conso / habituelle - 1.0
        if (hausse < seuil) return null
        val avantDernier = tri[tri.size - 2]
        val refAvant = consoMoyenne(tri.dropLast(2).takeLast(6))
        val deux = refAvant != null && avantDernier.conso / refAvant - 1.0 >= seuil

        val pistes = mutableListOf<String>()
        fun part(f: (Troncon) -> Boolean) = avant.count(f).toDouble() / avant.size
        if (TypeTrajet.MONTAGNE in dernier.trajets && part { TypeTrajet.MONTAGNE in it.trajets } < 0.5) pistes += "trajets en montagne"
        if (TypeTrajet.VILLE in dernier.trajets && part { TypeTrajet.VILLE in it.trajets } < 0.5) pistes += "plus de ville que d'habitude"
        if (dernier.sportive && part { it.sportive } < 0.5) pistes += "conduite sportive"
        if (dernier.charge && part { it.charge } < 0.5) pistes += "voiture chargée"
        if (dernier.remorque && part { it.remorque } < 0.5) pistes += "remorque"
        if (dernier.contientPartiel) pistes += "plein partiel dans le calcul (moins précis)"
        return AlerteConso(dernier.conso, habituelle, hausse, deux, pistes)
    }

    /** Conso par type de trajet. Un tronçon compte pour chacun des types notés. */
    fun statsParTrajet(troncons: List<Troncon>): List<StatTrajet> =
        TypeTrajet.entries.mapNotNull { type ->
            val l = troncons.filter { type in it.trajets }
            val c = consoMoyenne(l) ?: return@mapNotNull null
            StatTrajet(type, c, l.sumOf { it.distance }, l.size)
        }

    /** Classement des voitures, de la moins chère au km à la plus chère. */
    fun classement(voitures: List<Voiture>, pleins: List<Plein>): List<ClassementVoiture> =
        voitures.map { v ->
            val pv = pleins.filter { it.voitureId == v.id }
            val tr = troncons(pv)
            ClassementVoiture(v, coutAuKm(tr), consoMoyenne(tr), total(pv), tr.sumOf { it.distance })
        }.sortedWith(compareBy<ClassementVoiture, Double?>(nullsLast()) { it.coutKm })

    /** Volume typique d'un plein complet pour la voiture (moyenne des pleins complets), sinon le réservoir. */
    fun litresPleinType(voiture: Voiture, pleinsVoiture: List<Plein>): Double {
        val complets = pleinsVoiture.filter { it.complet }.takeLast(10)
        return if (complets.size >= 2) complets.map { it.litres }.average() else voiture.reservoirL
    }

    /**
     * Compare les stations pour un carburant, avec le dernier prix connu de chacune.
     * Le coût du détour = km en plus × conso × prix à cette station.
     */
    fun comparerStations(
        stations: List<Station>,
        prix: List<PrixStation>,
        carburant: Carburant,
        litresPlein: Double,
        consoL100: Double?,
        aujourdHui: LocalDate,
        ageMaxJours: Long = 60,
    ): ComparaisonStations {
        val conso = consoL100 ?: 0.0
        val offres = stations.mapNotNull { s ->
            val dernier = prix.filter { it.stationId == s.id && it.carburant == carburant }
                .maxWithOrNull(compareBy<PrixStation>({ it.jour }, { it.id })) ?: return@mapNotNull null
            val age = aujourdHui.toEpochDay() - dernier.jour
            if (age > ageMaxJours) return@mapNotNull null
            OffreStation(
                station = s,
                prix = dernier,
                ageJours = age,
                coutPlein = litresPlein * dernier.prix,
                coutDetour = s.detourKm * conso / 100.0 * dernier.prix,
            )
        }.sortedBy { it.coutTotal }
        return ComparaisonStations(offres, litresPlein)
    }

    fun trajet(distance: Double, allerRetour: Boolean, consoL100: Double, prixLitre: Double, peages: Double, personnes: Int): ResultatTrajet {
        val d = if (allerRetour) distance * 2 else distance
        val litres = d * consoL100 / 100.0
        val carbu = litres * prixLitre
        val total = carbu + peages
        return ResultatTrajet(d, litres, carbu, total, total / max(1, personnes))
    }

    /** Dépenses du mois en cours, toutes voitures confondues. */
    fun depenseMois(pleins: List<Plein>, aujourdHui: LocalDate): Double {
        val m = YearMonth.from(aujourdHui)
        return pleins.filter { mois(it.jour) == m }.sumOf { it.montant }
    }
}
