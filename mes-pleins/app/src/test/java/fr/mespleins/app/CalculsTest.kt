package fr.mespleins.app

import fr.mespleins.app.data.Carburant
import fr.mespleins.app.data.Conduite
import fr.mespleins.app.data.Plein
import fr.mespleins.app.data.PrixOfficiels
import fr.mespleins.app.data.PrixStation
import fr.mespleins.app.data.Station
import fr.mespleins.app.data.TypeTrajet
import fr.mespleins.app.data.Voiture
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.YearMonth

class CalculsTest {
    private val j0 = LocalDate.of(2026, 1, 1).toEpochDay()
    private var n = 1L
    private fun plein(jour: Long, km: Double, l: Double, complet: Boolean = true, prix: Double = 1.80, trajets: String = "", conduite: Conduite? = null) =
        Plein(id = n++, voitureId = 1, jour = jour, km = km, litres = l, prixLitre = prix, montant = l * prix,
            carburant = Carburant.SP98, complet = complet, trajets = trajets, conduite = conduite)

    @Test fun consoEntreDeuxPleinsComplets() {
        val t = Calculs.troncons(listOf(plein(j0, 10_000.0, 40.0), plein(j0 + 7, 10_500.0, 50.0)))
        assertEquals(1, t.size)
        assertEquals(10.0, t[0].conso, 1e-9)
        assertEquals(500.0, t[0].distance, 1e-9)
    }

    @Test fun pleinPartielCompteAuPleinCompletSuivant() {
        val pleins = listOf(
            plein(j0, 10_000.0, 40.0),
            plein(j0 + 3, 10_300.0, 20.0, complet = false),
            plein(j0 + 7, 10_600.0, 25.0),
        )
        val t = Calculs.troncons(pleins)
        assertEquals(1, t.size)
        assertEquals(45.0 / 600.0 * 100, t[0].conso, 1e-9)
        assertTrue(t[0].contientPartiel)
    }

    @Test fun partielsAvantLePremierCompletIgnores() {
        val pleins = listOf(plein(j0, 9_800.0, 10.0, complet = false), plein(j0 + 1, 10_000.0, 40.0), plein(j0 + 9, 10_400.0, 32.0))
        val t = Calculs.troncons(pleins)
        assertEquals(1, t.size)
        assertEquals(8.0, t[0].conso, 1e-9)
    }

    @Test fun ordreDeSaisieSansImportance() {
        val a = plein(j0, 10_000.0, 40.0); val b = plein(j0 + 7, 10_500.0, 50.0); val c = plein(j0 + 14, 11_000.0, 40.0)
        assertEquals(Calculs.troncons(listOf(a, b, c)).map { it.conso }, Calculs.troncons(listOf(c, a, b)).map { it.conso })
    }

    @Test fun moyennePondereeParLaDistance() {
        val pleins = listOf(plein(j0, 0.0, 50.0), plein(j0 + 1, 100.0, 20.0), plein(j0 + 10, 1_100.0, 60.0))
        // 80 L sur 1100 km, et non (20 + 6)/2 = 13
        assertEquals(80.0 / 1100 * 100, Calculs.consoMoyenne(Calculs.troncons(pleins))!!, 1e-9)
    }

    @Test fun coutAuKm() {
        val t = Calculs.troncons(listOf(plein(j0, 0.0, 40.0, prix = 2.0), plein(j0 + 5, 500.0, 40.0, prix = 2.0)))
        assertEquals(80.0 / 500.0, Calculs.coutAuKm(t)!!, 1e-9)
    }

    @Test fun budgetsMensuelsEtAnnuels() {
        val p = listOf(
            plein(LocalDate.of(2026, 1, 5).toEpochDay(), 0.0, 10.0, prix = 2.0),
            plein(LocalDate.of(2026, 1, 25).toEpochDay(), 100.0, 10.0, prix = 2.0),
            plein(LocalDate.of(2026, 3, 2).toEpochDay(), 200.0, 10.0, prix = 2.0),
            plein(LocalDate.of(2025, 12, 2).toEpochDay(), 0.0, 5.0, prix = 2.0),
        )
        val m = Calculs.depensesParMois(p)
        assertEquals(40.0, m[YearMonth.of(2026, 1)]!!, 1e-9)
        assertEquals(20.0, m[YearMonth.of(2026, 3)]!!, 1e-9)
        val continus = Calculs.depensesMoisContinus(p, YearMonth.of(2026, 3), 4)
        assertEquals(listOf(10.0, 40.0, 0.0, 20.0), continus.map { it.second })
        assertEquals(mapOf(2025 to 10.0, 2026 to 60.0), Calculs.depensesParAn(p))
        assertEquals(70.0, Calculs.total(p), 1e-9)
        assertEquals(20.0, Calculs.depenseMois(p, LocalDate.of(2026, 3, 15)), 1e-9)
    }

    @Test fun autonomieApresPleinComplet() {
        val v = Voiture(id = 1, nom = "Test", reservoirL = 60.0)
        val p = listOf(plein(j0, 0.0, 50.0), plein(j0 + 10, 1_000.0, 80.0 - 20.0)) // 6 L/100... 60 L / 1000 km
        val e = Calculs.autonomie(v, p, LocalDate.ofEpochDay(j0 + 10))!!
        assertEquals(60.0, e.litresRestants, 1e-6)
        assertEquals(1000.0, e.kmRestants, 1e-6)
        // 10 jours plus tard, rythme = 100 km/j → 1000 km roulés → 0 L
        val e2 = Calculs.autonomie(v, p, LocalDate.ofEpochDay(j0 + 15))!!
        assertEquals(500.0, e2.kmDepuisPlein, 1e-6)
        assertEquals(30.0, e2.litresRestants, 1e-6)
    }

    @Test fun autonomieAvecReleveDuCompteur() {
        val v = Voiture(id = 1, nom = "T", reservoirL = 60.0, releveKm = 1_300.0, releveJour = j0 + 10)
        val p = listOf(plein(j0, 0.0, 50.0), plein(j0 + 10, 1_000.0, 60.0))
        val e = Calculs.autonomie(v, p, LocalDate.ofEpochDay(j0 + 10))!!
        assertTrue(e.viaReleve)
        assertEquals(60.0 - 300 * 6.0 / 100, e.litresRestants, 1e-6)
    }

    @Test fun autonomieAvecPleinPartielApresComplet() {
        val v = Voiture(id = 1, nom = "T", reservoirL = 60.0)
        val p = listOf(plein(j0, 0.0, 50.0), plein(j0 + 10, 1_000.0, 60.0), plein(j0 + 15, 1_500.0, 10.0, complet = false))
        val e = Calculs.autonomie(v, p, LocalDate.ofEpochDay(j0 + 15))!!
        // 60 - 500 km × 6 L/100 = 30, + 10 L = 40 L
        assertEquals(40.0, e.litresRestants, 1e-6)
    }

    @Test fun pasDAutonomieSansConso() {
        assertNull(Calculs.autonomie(Voiture(id = 1, nom = "T"), listOf(plein(j0, 0.0, 40.0)), LocalDate.ofEpochDay(j0)))
    }

    @Test fun alerteSurHausseNette() {
        val p = mutableListOf(plein(j0, 0.0, 40.0))
        var km = 0.0
        repeat(5) { k -> km += 500; p += plein(j0 + 7L * (k + 1), km, 40.0) } // 8 L/100
        km += 500; p += plein(j0 + 50, km, 50.0, trajets = TypeTrajet.MONTAGNE.name) // 10 L/100
        val a = Calculs.alerteConso(Calculs.troncons(p))
        assertNotNull(a)
        assertEquals(0.25, a!!.hausse, 1e-9)
        assertTrue(a.explicationsPossibles.any { it.contains("montagne") })
        assertFalse(a.deuxDeSuite)
    }

    @Test fun pasDAlerteSiStable() {
        val p = mutableListOf(plein(j0, 0.0, 40.0))
        var km = 0.0
        repeat(6) { k -> km += 500; p += plein(j0 + 7L * (k + 1), km, 41.0 + (k % 2)) }
        assertNull(Calculs.alerteConso(Calculs.troncons(p)))
    }

    @Test fun statsParTypeDeTrajet() {
        val p = listOf(
            plein(j0, 0.0, 40.0),
            plein(j0 + 7, 400.0, 40.0, trajets = "VILLE"),
            plein(j0 + 14, 1_000.0, 36.0, trajets = "AUTOROUTE"),
        )
        val s = Calculs.statsParTrajet(Calculs.troncons(p)).associateBy { it.type }
        assertEquals(10.0, s[TypeTrajet.VILLE]!!.conso, 1e-9)
        assertEquals(6.0, s[TypeTrajet.AUTOROUTE]!!.conso, 1e-9)
        assertNull(s[TypeTrajet.MONTAGNE])
    }

    @Test fun classementDuMoinsCherAuPlusCher() {
        val v1 = Voiture(id = 1, nom = "Gourmande"); val v2 = Voiture(id = 2, nom = "Sobre"); val v3 = Voiture(id = 3, nom = "Sans données")
        val p = listOf(
            plein(j0, 0.0, 40.0).copy(voitureId = 1), plein(j0 + 7, 400.0, 48.0).copy(voitureId = 1),
            plein(j0, 0.0, 40.0).copy(voitureId = 2), plein(j0 + 7, 400.0, 24.0).copy(voitureId = 2),
        )
        assertEquals(listOf("Sobre", "Gourmande", "Sans données"), Calculs.classement(listOf(v1, v2, v3), p).map { it.voiture.nom })
    }

    @Test fun comparateurAvecDetour() {
        val aujourdHui = LocalDate.ofEpochDay(j0 + 30)
        val proche = Station(id = 1, nom = "Proche", detourKm = 0.0)
        val loin = Station(id = 2, nom = "Loin mais moins chère", detourKm = 20.0)
        val prix = listOf(
            PrixStation(1, 1, Carburant.SP98, 1.90, j0 + 29),
            PrixStation(2, 2, Carburant.SP98, 1.85, j0 + 29),
            PrixStation(3, 2, Carburant.SP98, 1.70, j0), // ancien (> 60 j ? non : 30 j) mais remplacé par le plus récent
        )
        // 50 L : proche = 95 €, loin = 92,50 + 20 km × 10 L/100 × 1,85 = 96,20 €
        val c = Calculs.comparerStations(listOf(proche, loin), prix, Carburant.SP98, 50.0, 10.0, aujourdHui)
        assertEquals("Proche", c.moinsChere!!.station.nom)
        assertEquals(96.2 - 95.0, c.economie, 1e-9)
        // Sans détour, la plus loin gagne
        val c2 = Calculs.comparerStations(listOf(proche, loin.copy(detourKm = 0.0)), prix, Carburant.SP98, 50.0, 10.0, aujourdHui)
        assertEquals(2L, c2.moinsChere!!.station.id)
        assertEquals(2.5, c2.economie, 1e-9)
    }

    @Test fun comparateurIgnoreLesPrixTropAnciens() {
        val s = Station(id = 1, nom = "S")
        val c = Calculs.comparerStations(listOf(s), listOf(PrixStation(1, 1, Carburant.SP98, 1.9, j0)), Carburant.SP98, 50.0, 8.0, LocalDate.ofEpochDay(j0 + 61))
        assertTrue(c.offres.isEmpty())
    }

    @Test fun calculateurDeTrajet() {
        val r = Calculs.trajet(150.0, allerRetour = true, consoL100 = 8.0, prixLitre = 1.9, peages = 12.0, personnes = 3)
        assertEquals(300.0, r.distanceTotale, 1e-9)
        assertEquals(24.0, r.litres, 1e-9)
        assertEquals(24 * 1.9 + 12, r.coutTotal, 1e-9)
        assertEquals((24 * 1.9 + 12) / 3, r.parPersonne, 1e-9)
    }

    @Test fun rechercheParStationEtMois() {
        val p = plein(LocalDate.of(2026, 11, 14).toEpochDay(), 0.0, 40.0).copy(stationNom = "Intermarché Écully")
        assertTrue(Format.correspond(p, "inter"))
        assertTrue(Format.correspond(p, "ecully"))
        assertTrue(Format.correspond(p, "novembre"))
        assertTrue(Format.correspond(p, "Novembre 2026"))
        assertTrue(Format.correspond(p, "11/2026"))
        assertTrue(Format.correspond(p, "2026-11"))
        assertFalse(Format.correspond(p, "octobre"))
        assertFalse(Format.correspond(p, "total"))
    }

    @Test fun lectureNombresFrancais() {
        assertEquals(1.859, Format.lire("1,859")!!, 1e-9)
        assertEquals(42.5, Format.lire(" 42.5 ")!!, 1e-9)
        assertNull(Format.lire("abc"))
    }

    @Test fun analyseReponsePrixOfficiels() {
        val json = """
        {"total_count": 1, "results": [
          {"id": 69009001, "cp": "69009", "adresse": "12 Rue de Bourgogne", "ville": "Lyon",
           "gazole_prix": 1.629, "gazole_maj": "2026-12-15T08:12:00+00:00",
           "sp98_prix": "1.879", "sp98_maj": "2026-12-14T18:00:00+00:00",
           "e10_prix": null, "sp95_prix": 1789}
        ]}
        """.trimIndent()
        val r = PrixOfficiels.analyser(json)
        assertEquals(1, r.size)
        val s = r[0]
        assertEquals("69009001", s.id)
        assertEquals("12 Rue de Bourgogne, Lyon", s.nomPropose)
        val prix = s.prix.associateBy { it.carburant }
        assertEquals(1.629, prix[Carburant.GAZOLE]!!.prix, 1e-9)
        assertEquals(LocalDate.of(2026, 12, 15).toEpochDay(), prix[Carburant.GAZOLE]!!.jour)
        assertEquals(1.879, prix[Carburant.SP98]!!.prix, 1e-9)
        assertEquals(1.789, prix[Carburant.SP95]!!.prix, 1e-9)
        assertNull(prix[Carburant.E10])
    }

    /** Réponse réelle du service (16/12/2026), avec « select ». */
    @Test fun analyseReponseReelle() {
        val r = PrixOfficiels.analyser("""{"total_count": 1, "results": [{"id": 69132001, "cp": "69130", "adresse": "Avenue du Bon Pasteur", "ville": "\u00c9cully", "gazole_prix": 1.946, "gazole_maj": "2026-12-15T22:49:00+00:00", "sp95_prix": 1.939, "sp95_maj": "2026-12-15T22:49:00+00:00", "sp98_prix": 2.006, "sp98_maj": "2026-12-15T22:49:00+00:00", "e10_prix": 1.935, "e10_maj": "2026-12-15T22:49:00+00:00", "e85_prix": 0.78, "e85_maj": "2026-12-15T22:49:00+00:00", "gplc_prix": 1.001, "gplc_maj": "2026-12-15T22:49:00+00:00"}]}""")
        val s = r.single()
        assertEquals("69132001", s.id)
        assertEquals("Avenue du Bon Pasteur, Écully", s.nomPropose)
        assertEquals(6, s.prix.size)
        assertEquals(2.006, s.prix.first { it.carburant == Carburant.SP98 }.prix, 1e-9)
        assertEquals(0.78, s.prix.first { it.carburant == Carburant.E85 }.prix, 1e-9)
        assertEquals(LocalDate.of(2026, 12, 15).toEpochDay(), s.prix.first { it.carburant == Carburant.GAZOLE }.jour)
    }
}
