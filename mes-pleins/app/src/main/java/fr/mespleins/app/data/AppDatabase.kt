package fr.mespleins.app.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.TypeConverter
import androidx.room.TypeConverters

class Convertisseurs {
    @TypeConverter fun carburantVersTexte(c: Carburant?): String? = c?.name
    @TypeConverter fun texteVersCarburant(s: String?): Carburant? = s?.let { n -> Carburant.entries.firstOrNull { it.name == n } }
    @TypeConverter fun conduiteVersTexte(c: Conduite?): String? = c?.name
    @TypeConverter fun texteVersConduite(s: String?): Conduite? = s?.let { n -> Conduite.entries.firstOrNull { it.name == n } }
    @TypeConverter fun sourceVersTexte(c: SourcePrix?): String? = c?.name
    @TypeConverter fun texteVersSource(s: String?): SourcePrix? = s?.let { n -> SourcePrix.entries.firstOrNull { it.name == n } }
}

@Database(
    entities = [Voiture::class, Plein::class, Station::class, PrixStation::class],
    version = 1,
    exportSchema = true,
)
@TypeConverters(Convertisseurs::class)
abstract class AppDatabase : RoomDatabase() {
    abstract fun voitures(): VoitureDao
    abstract fun pleins(): PleinDao
    abstract fun stations(): StationDao
    abstract fun prix(): PrixDao
    abstract fun maintenance(): MaintenanceDao

    companion object {
        @Volatile private var instance: AppDatabase? = null
        fun get(context: Context): AppDatabase = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(context.applicationContext, AppDatabase::class.java, "mes-pleins.db")
                .build().also { instance = it }
        }
    }
}
