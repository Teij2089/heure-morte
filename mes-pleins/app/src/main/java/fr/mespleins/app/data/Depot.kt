package fr.mespleins.app.data

import android.content.Context
import fr.mespleins.app.widget.ConsoWidgetProvider
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import java.io.File
import java.time.LocalDate

data class Donnees(
    val voitures: List<Voiture> = emptyList(),
    val pleins: List<Plein> = emptyList(),
    val stations: List<Station> = emptyList(),
    val prix: List<PrixStation> = emptyList(),
    val reglages: Reglages = Reglages(),
    val charge: Boolean = false,
) {
    fun voiture(id: Long) = voitures.firstOrNull { it.id == id }
    fun pleinsDe(id: Long) = pleins.filter { it.voitureId == id }
    /** Voiture choisie dans les réglages, sinon la première. */
    val voitureCourante: Voiture? get() = voiture(reglages.voitureCourante) ?: voitures.firstOrNull()
}

/** Point d'accès unique aux données locales. */
class Depot(
    private val context: Context,
    val db: AppDatabase,
    val reglages: DepotReglages,
) {
    val dossierPhotos: File get() = File(context.filesDir, "photos").apply { mkdirs() }

    val donnees: Flow<Donnees> = combine(
        db.voitures().tout(), db.pleins().tout(), db.stations().tout(), db.prix().tout(), reglages.flux,
    ) { v, p, s, x, r -> Donnees(v, p, s, x, r, charge = true) }

    private fun apresModif() = ConsoWidgetProvider.rafraichir(context)

    suspend fun initialiserSiBesoin() {
        if (reglages.actuel.premierLancementFait) return
        if (db.voitures().nombre() == 0) {
            // Les 4 voitures de départ. Capacités de réservoir indicatives : à vérifier et ajuster.
            listOf(
                Voiture(nom = "Subaru WRX", modele = "Subaru Impreza WRX", carburant = Carburant.SP98, reservoirL = 60.0, couleur = 0xFF1E5AA8.toInt()),
                Voiture(nom = "Nissan 350Z", modele = "Nissan 350Z", carburant = Carburant.SP98, reservoirL = 76.0, couleur = 0xFFC62828.toInt()),
                Voiture(nom = "Mazda RX-8", modele = "Mazda RX-8 (moteur rotatif)", carburant = Carburant.SP98, reservoirL = 61.0, couleur = 0xFFEF6C00.toInt()),
                Voiture(nom = "BMW E61", modele = "BMW Série 5 Touring E61 diesel", carburant = Carburant.GAZOLE, reservoirL = 70.0, couleur = 0xFF455A64.toInt()),
            ).forEach { db.voitures().inserer(it) }
        }
        reglages.maj { it.copy(premierLancementFait = true) }
    }

    // ---- Voitures
    suspend fun enregistrerVoiture(v: Voiture): Long {
        val id = if (v.id == 0L) db.voitures().inserer(v) else { db.voitures().maj(v); v.id }
        apresModif(); return id
    }

    suspend fun supprimerVoiture(v: Voiture) {
        db.pleins().liste().filter { it.voitureId == v.id }.forEach { supprimerPhotos(it.listePhotos) }
        db.voitures().supprimer(v)
        if (reglages.actuel.voitureCourante == v.id) reglages.maj { it.copy(voitureCourante = 0) }
        apresModif()
    }

    suspend fun noterReleve(voiture: Voiture, km: Double) {
        db.voitures().maj(voiture.copy(releveKm = km, releveJour = LocalDate.now().toEpochDay()))
        apresModif()
    }

    // ---- Pleins
    /**
     * Enregistre un plein. Si [memoriserPrix], le prix au litre est aussi ajouté à
     * l'historique de la station (créée si besoin).
     */
    suspend fun enregistrerPlein(p: Plein, memoriserPrix: Boolean): Long {
        var plein = p
        if (plein.stationId == null && plein.stationNom.isNotBlank()) {
            val existante = db.stations().parNom(plein.stationNom.trim())
            val sid = existante?.id ?: db.stations().inserer(Station(nom = plein.stationNom.trim()))
            plein = plein.copy(stationId = sid)
        }
        val id = if (plein.id == 0L) db.pleins().inserer(plein) else { db.pleins().maj(plein); plein.id }
        val sid = plein.stationId
        if (memoriserPrix && sid != null && plein.prixLitre > 0) {
            ajouterPrix(PrixStation(stationId = sid, carburant = plein.carburant, prix = plein.prixLitre, jour = plein.jour, source = SourcePrix.PLEIN))
        }
        apresModif()
        return id
    }

    suspend fun supprimerPlein(p: Plein) {
        supprimerPhotos(p.listePhotos)
        db.pleins().supprimer(p)
        apresModif()
    }

    fun supprimerPhotos(noms: List<String>) {
        noms.forEach { File(dossierPhotos, it).delete() }
    }

    // ---- Stations et prix
    suspend fun enregistrerStation(s: Station): Long =
        if (s.id == 0L) db.stations().inserer(s) else { db.stations().maj(s); s.id }

    suspend fun supprimerStation(s: Station) = db.stations().supprimer(s)

    /** Un seul prix par station, carburant et jour : le dernier saisi remplace l'ancien. */
    suspend fun ajouterPrix(p: PrixStation) {
        val existant = db.prix().memeJour(p.stationId, p.carburant, p.jour)
        db.prix().inserer(if (existant != null) p.copy(id = existant.id) else p)
        apresModif()
    }

    suspend fun supprimerPrix(p: PrixStation) = db.prix().supprimer(p)
}
