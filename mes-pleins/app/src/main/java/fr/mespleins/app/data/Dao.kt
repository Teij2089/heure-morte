package fr.mespleins.app.data

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface VoitureDao {
    @Query("SELECT * FROM voitures ORDER BY id")
    fun tout(): Flow<List<Voiture>>

    @Query("SELECT * FROM voitures ORDER BY id")
    suspend fun liste(): List<Voiture>

    @Query("SELECT * FROM voitures WHERE id = :id")
    suspend fun parId(id: Long): Voiture?

    @Insert
    suspend fun inserer(v: Voiture): Long

    @Update
    suspend fun maj(v: Voiture)

    @Delete
    suspend fun supprimer(v: Voiture)

    @Query("SELECT COUNT(*) FROM voitures")
    suspend fun nombre(): Int
}

@Dao
interface PleinDao {
    @Query("SELECT * FROM pleins ORDER BY jour DESC, km DESC")
    fun tout(): Flow<List<Plein>>

    @Query("SELECT * FROM pleins ORDER BY jour DESC, km DESC")
    suspend fun liste(): List<Plein>

    @Query("SELECT * FROM pleins WHERE id = :id")
    suspend fun parId(id: Long): Plein?

    @Insert
    suspend fun inserer(p: Plein): Long

    @Update
    suspend fun maj(p: Plein)

    @Delete
    suspend fun supprimer(p: Plein)
}

@Dao
interface StationDao {
    @Query("SELECT * FROM stations ORDER BY nom COLLATE NOCASE")
    fun tout(): Flow<List<Station>>

    @Query("SELECT * FROM stations ORDER BY nom COLLATE NOCASE")
    suspend fun liste(): List<Station>

    @Query("SELECT * FROM stations WHERE id = :id")
    suspend fun parId(id: Long): Station?

    @Query("SELECT * FROM stations WHERE idOfficiel = :idOfficiel LIMIT 1")
    suspend fun parIdOfficiel(idOfficiel: String): Station?

    @Query("SELECT * FROM stations WHERE nom = :nom COLLATE NOCASE LIMIT 1")
    suspend fun parNom(nom: String): Station?

    @Insert
    suspend fun inserer(s: Station): Long

    @Update
    suspend fun maj(s: Station)

    @Delete
    suspend fun supprimer(s: Station)
}

@Dao
interface PrixDao {
    @Query("SELECT * FROM prix ORDER BY jour DESC, id DESC")
    fun tout(): Flow<List<PrixStation>>

    @Query("SELECT * FROM prix ORDER BY jour DESC, id DESC")
    suspend fun liste(): List<PrixStation>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun inserer(p: PrixStation): Long

    @Query("SELECT * FROM prix WHERE stationId = :stationId AND carburant = :carburant AND jour = :jour LIMIT 1")
    suspend fun memeJour(stationId: Long, carburant: Carburant, jour: Long): PrixStation?

    @Delete
    suspend fun supprimer(p: PrixStation)
}

@Dao
interface MaintenanceDao {
    @Query("DELETE FROM prix") suspend fun viderPrix()
    @Query("DELETE FROM pleins") suspend fun viderPleins()
    @Query("DELETE FROM stations") suspend fun viderStations()
    @Query("DELETE FROM voitures") suspend fun viderVoitures()
    @Insert suspend fun insererVoitures(l: List<Voiture>)
    @Insert suspend fun insererStations(l: List<Station>)
    @Insert suspend fun insererPleins(l: List<Plein>)
    @Insert suspend fun insererPrix(l: List<PrixStation>)

    @Transaction
    suspend fun remplacerTout(v: List<Voiture>, s: List<Station>, p: List<Plein>, x: List<PrixStation>) {
        viderPrix(); viderPleins(); viderStations(); viderVoitures()
        insererVoitures(v); insererStations(s); insererPleins(p); insererPrix(x)
    }
}
