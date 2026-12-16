package fr.mespleins.app.io

import android.content.Context
import android.net.Uri
import fr.mespleins.app.data.Depot
import fr.mespleins.app.data.Plein
import fr.mespleins.app.data.PrixStation
import fr.mespleins.app.data.Reglages
import fr.mespleins.app.data.Station
import fr.mespleins.app.data.Voiture
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

@Serializable
data class ContenuSauvegarde(
    val format: Int = 1,
    val appli: String = "Mes Pleins",
    val creeLe: String,
    val voitures: List<Voiture>,
    val stations: List<Station>,
    val pleins: List<Plein>,
    val prix: List<PrixStation>,
    val reglages: Reglages,
)

/**
 * Sauvegarde complète dans un fichier ZIP : sauvegarde.json + dossier photos/.
 * À copier sur un ordinateur, un cloud ou une clé USB pour changer de téléphone.
 */
object Sauvegarde {
    private val json = Json { prettyPrint = true; ignoreUnknownKeys = true; encodeDefaults = true }

    suspend fun exporter(context: Context, depot: Depot, uri: Uri): Int = withContext(Dispatchers.IO) {
        val db = depot.db
        val contenu = ContenuSauvegarde(
            creeLe = java.time.LocalDateTime.now().toString(),
            voitures = db.voitures().liste(),
            stations = db.stations().liste(),
            pleins = db.pleins().liste(),
            prix = db.prix().liste(),
            reglages = depot.reglages.actuel,
        )
        var nbPhotos = 0
        context.contentResolver.openOutputStream(uri)!!.use { os ->
            ZipOutputStream(os.buffered()).use { zip ->
                zip.putNextEntry(ZipEntry("sauvegarde.json"))
                zip.write(json.encodeToString(contenu).toByteArray())
                zip.closeEntry()
                contenu.pleins.flatMap { it.listePhotos }.distinct().forEach { nom ->
                    val f = File(depot.dossierPhotos, nom)
                    if (f.exists()) {
                        zip.putNextEntry(ZipEntry("photos/$nom"))
                        f.inputStream().use { it.copyTo(zip) }
                        zip.closeEntry()
                        nbPhotos++
                    }
                }
            }
        }
        nbPhotos
    }

    /** Remplace toutes les données actuelles par celles du fichier. */
    suspend fun restaurer(context: Context, depot: Depot, uri: Uri): ContenuSauvegarde = withContext(Dispatchers.IO) {
        var contenu: ContenuSauvegarde? = null
        val tmp = File(context.cacheDir, "restauration").apply { deleteRecursively(); mkdirs() }
        context.contentResolver.openInputStream(uri)!!.use { ins ->
            ZipInputStream(ins.buffered()).use { zip ->
                var e = zip.nextEntry
                while (e != null) {
                    when {
                        e.name == "sauvegarde.json" ->
                            contenu = json.decodeFromString<ContenuSauvegarde>(zip.readBytes().decodeToString())
                        e.name.startsWith("photos/") && !e.isDirectory -> {
                            val nom = File(e.name).name // pas de chemin relatif malveillant
                            if (nom.isNotBlank()) File(tmp, nom).outputStream().use { zip.copyTo(it) }
                        }
                    }
                    e = zip.nextEntry
                }
            }
        }
        val c = contenu ?: error("Ce fichier n'est pas une sauvegarde Mes Pleins.")
        depot.db.maintenance().remplacerTout(c.voitures, c.stations, c.pleins, c.prix)
        depot.dossierPhotos.listFiles()?.forEach { it.delete() }
        tmp.listFiles()?.forEach { it.copyTo(File(depot.dossierPhotos, it.name), overwrite = true) }
        tmp.deleteRecursively()
        depot.reglages.maj { c.reglages.copy(premierLancementFait = true) }
        c
    }
}
