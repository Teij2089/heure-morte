package fr.mespleins.app.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.LocalDate
import java.time.OffsetDateTime

/**
 * Données publiques « Prix des carburants en France – flux instantané (v2) ».
 *
 * Source : site gouvernemental prix-carburants.gouv.fr (ministère de l'Économie).
 * Les stations-service sont tenues de déclarer chaque changement de prix ; le flux
 * est republié en continu (environ toutes les 10 minutes) sur data.economie.gouv.fr
 * sous Licence Ouverte (Etalab). Gratuit, sans compte ni clé d'API.
 *
 * L'appli n'interroge ce service que lorsque vous appuyez sur « Chercher » ou
 * « Actualiser » : aucune requête en arrière-plan, aucune donnée personnelle envoyée
 * (seulement le code postal ou la ville tapés, ou l'identifiant de la station).
 */
object PrixOfficiels {
    private const val BASE =
        "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records"

    data class PrixOfficiel(val carburant: Carburant, val prix: Double, val jour: Long)

    data class StationOfficielle(
        val id: String,
        val adresse: String,
        val ville: String,
        val cp: String,
        val prix: List<PrixOfficiel>,
    ) {
        val nomPropose: String get() = listOf(adresse, ville).filter { it.isNotBlank() }.joinToString(", ").ifBlank { "Station $id" }
    }

    private val champs = listOf(
        Carburant.GAZOLE to "gazole",
        Carburant.SP95 to "sp95",
        Carburant.SP98 to "sp98",
        Carburant.E10 to "e10",
        Carburant.E85 to "e85",
        Carburant.GPL to "gplc",
    )

    /** Recherche par code postal (5 chiffres) ou par nom de ville. */
    suspend fun chercher(saisie: String): List<StationOfficielle> {
        val s = saisie.trim()
        require(s.isNotEmpty()) { "Tapez un code postal ou une ville." }
        val where = if (s.matches(Regex("\\d{5}"))) "cp=\"$s\"" else "search(ville, \"${s.replace("\"", "")}\")"
        return requete(where, 60)
    }

    /** Relit les prix actuels d'une station enregistrée. */
    suspend fun parId(id: String): StationOfficielle? {
        val numerique = id.all { it.isDigit() }
        val res = runCatching { requete(if (numerique) "id=$id" else "id=\"$id\"", 1) }
            .recoverCatching { requete("id=\"$id\"", 1) }
            .getOrThrow()
        return res.firstOrNull()
    }

    private suspend fun requete(where: String, limite: Int): List<StationOfficielle> = withContext(Dispatchers.IO) {
        // « select » : seulement les champs utiles (réponse légère, pas les horaires).
        val select = (listOf("id", "cp", "adresse", "ville") + champs.flatMap { (_, c) -> listOf("${c}_prix", "${c}_maj") }).joinToString(",")
        val url = URL("$BASE?where=${URLEncoder.encode(where, "UTF-8")}&select=${URLEncoder.encode(select, "UTF-8")}&limit=$limite")
        val c = url.openConnection() as HttpURLConnection
        c.connectTimeout = 15000
        c.readTimeout = 20000
        c.setRequestProperty("Accept", "application/json")
        c.setRequestProperty("User-Agent", "MesPleins-Android")
        try {
            val code = c.responseCode
            if (code != 200) throw IllegalStateException("Le service a répondu $code")
            val texte = c.inputStream.bufferedReader().use { it.readText() }
            analyser(texte)
        } finally {
            c.disconnect()
        }
    }

    /** Analyse la réponse JSON (fonction séparée pour les tests). */
    fun analyser(json: String): List<StationOfficielle> {
        val racine = Json.parseToJsonElement(json).jsonObject
        val res = racine["results"]?.takeUnless { it is JsonNull }?.jsonArray ?: return emptyList()
        return res.map { e ->
            val o = e.jsonObject
            val prix = champs.mapNotNull { (carbu, cle) ->
                var p = nombre(o["${cle}_prix"]) ?: return@mapNotNull null
                if (p > 10) p /= 1000.0 // anciens formats en millièmes d'euro
                if (p <= 0) return@mapNotNull null
                PrixOfficiel(carbu, p, jour(texte(o["${cle}_maj"])))
            }
            StationOfficielle(
                id = texte(o["id"]).removeSuffix(".0"),
                adresse = texte(o["adresse"]),
                ville = texte(o["ville"]),
                cp = texte(o["cp"]),
                prix = prix,
            )
        }.filter { it.id.isNotEmpty() }
    }

    private fun texte(e: JsonElement?): String =
        (e as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content ?: ""

    private fun nombre(e: JsonElement?): Double? =
        (e as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content?.replace(',', '.')?.toDoubleOrNull()

    private fun jour(iso: String): Long =
        runCatching { OffsetDateTime.parse(iso).toLocalDate().toEpochDay() }
            .recoverCatching { LocalDate.parse(iso.take(10)).toEpochDay() }
            .getOrDefault(LocalDate.now().toEpochDay())

    /** Enregistre (ou met à jour) la station et ses prix dans la base locale. */
    suspend fun importer(depot: Depot, s: StationOfficielle, stationExistante: Station? = null): Long {
        val st = stationExistante ?: depot.db.stations().parIdOfficiel(s.id)
        val id = st?.id ?: depot.enregistrerStation(Station(nom = s.nomPropose, adresse = s.adresse, ville = "${s.cp} ${s.ville}".trim(), idOfficiel = s.id))
        s.prix.forEach { depot.ajouterPrix(PrixStation(stationId = id, carburant = it.carburant, prix = it.prix, jour = it.jour, source = SourcePrix.OFFICIEL)) }
        return id
    }
}
