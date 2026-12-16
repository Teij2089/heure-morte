package fr.mespleins.app.data

import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey
import kotlinx.serialization.Serializable

enum class Carburant(val libelle: String, val court: String) {
    SP95("SP95", "SP95"),
    SP98("SP98", "SP98"),
    E10("SP95-E10", "E10"),
    E85("E85 (bioéthanol)", "E85"),
    GAZOLE("Gazole (diesel)", "Diesel"),
    GPL("GPL", "GPL");
}

/** Type de trajets effectués avec le plein précédent. */
enum class TypeTrajet(val libelle: String) {
    VILLE("Ville"),
    ROUTE("Route"),
    AUTOROUTE("Autoroute"),
    MONTAGNE("Montagne");
}

enum class Conduite(val libelle: String) {
    ECO("Éco"),
    NORMALE("Normale"),
    SPORTIVE("Sportive");
}

enum class SourcePrix { MANUEL, PLEIN, OFFICIEL }

@Serializable
@Entity(tableName = "voitures")
data class Voiture(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val nom: String,
    val modele: String = "",
    val carburant: Carburant = Carburant.SP95,
    /** Capacité du réservoir en litres. */
    val reservoirL: Double = 50.0,
    /** Dernier relevé de compteur saisi hors plein (pour l'autonomie), 0 si aucun. */
    val releveKm: Double = 0.0,
    /** Date du dernier relevé (epochDay), 0 si aucun. */
    val releveJour: Long = 0,
    val couleur: Int = 0,
    val notes: String = "",
)

@Serializable
@Entity(
    tableName = "pleins",
    foreignKeys = [ForeignKey(
        entity = Voiture::class,
        parentColumns = ["id"],
        childColumns = ["voitureId"],
        onDelete = ForeignKey.CASCADE,
    )],
    indices = [Index("voitureId"), Index("stationId")],
)
data class Plein(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val voitureId: Long,
    /** Date du plein (LocalDate.toEpochDay()). */
    val jour: Long,
    val km: Double,
    val litres: Double,
    val prixLitre: Double,
    /** Montant payé. Par défaut litres × prix, modifiable (arrondis de la pompe). */
    val montant: Double,
    val stationId: Long? = null,
    val stationNom: String = "",
    val carburant: Carburant,
    val complet: Boolean = true,
    /** Types de trajets, séparés par des virgules (noms de [TypeTrajet]). */
    val trajets: String = "",
    val conduite: Conduite? = null,
    val charge: Boolean = false,
    val remorque: Boolean = false,
    val note: String = "",
    /** Noms des fichiers photo (dans files/photos), séparés par « | ». */
    val photos: String = "",
) {
    val typesTrajet: Set<TypeTrajet>
        get() = trajets.split(',').mapNotNull { n -> TypeTrajet.entries.firstOrNull { it.name == n.trim() } }.toSet()

    val listePhotos: List<String>
        get() = photos.split('|').map { it.trim() }.filter { it.isNotEmpty() }
}

@Serializable
@Entity(tableName = "stations")
data class Station(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val nom: String,
    val adresse: String = "",
    val ville: String = "",
    /** Kilomètres en plus (aller-retour) pour y aller par rapport à mon trajet habituel. */
    val detourKm: Double = 0.0,
    /** Identifiant de la station sur prix-carburants.gouv.fr, si elle vient des données officielles. */
    val idOfficiel: String? = null,
    val favorite: Boolean = true,
)

@Serializable
@Entity(
    tableName = "prix",
    foreignKeys = [ForeignKey(
        entity = Station::class,
        parentColumns = ["id"],
        childColumns = ["stationId"],
        onDelete = ForeignKey.CASCADE,
    )],
    indices = [Index("stationId")],
)
data class PrixStation(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val stationId: Long,
    val carburant: Carburant,
    val prix: Double,
    val jour: Long,
    val source: SourcePrix = SourcePrix.MANUEL,
)
