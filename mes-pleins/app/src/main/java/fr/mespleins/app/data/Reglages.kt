package fr.mespleins.app.data

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.Serializable

@Serializable
data class Reglages(
    /** Objectif de budget carburant mensuel (toutes voitures), 0 = aucun. */
    val budgetMensuel: Double = 0.0,
    /** Voiture affichée par défaut (écran Aujourd'hui, widget). 0 = la première. */
    val voitureCourante: Long = 0,
    val rappelsActifs: Boolean = true,
    /** Rappel quand l'autonomie estimée passe sous ce nombre de km. */
    val seuilAutonomieKm: Int = 80,
    /** Rappel quand aucun plein n'a été noté depuis ce nombre de jours. */
    val joursSansPlein: Int = 21,
    /** 0 = suivre le système, 1 = clair, 2 = sombre. */
    val theme: Int = 0,
    val premierLancementFait: Boolean = false,
)

/** Réglages stockés dans les SharedPreferences, exposés en StateFlow. */
class DepotReglages(context: Context) {
    private val prefs = context.getSharedPreferences("reglages", Context.MODE_PRIVATE)
    private val etat = MutableStateFlow(lire())
    val flux: StateFlow<Reglages> = etat

    private fun lire() = Reglages(
        budgetMensuel = prefs.getFloat("budgetMensuel", 0f).toDouble(),
        voitureCourante = prefs.getLong("voitureCourante", 0),
        rappelsActifs = prefs.getBoolean("rappelsActifs", true),
        seuilAutonomieKm = prefs.getInt("seuilAutonomieKm", 80),
        joursSansPlein = prefs.getInt("joursSansPlein", 21),
        theme = prefs.getInt("theme", 0),
        premierLancementFait = prefs.getBoolean("premierLancementFait", false),
    )

    fun maj(transfo: (Reglages) -> Reglages) {
        val r = transfo(etat.value)
        prefs.edit()
            .putFloat("budgetMensuel", r.budgetMensuel.toFloat())
            .putLong("voitureCourante", r.voitureCourante)
            .putBoolean("rappelsActifs", r.rappelsActifs)
            .putInt("seuilAutonomieKm", r.seuilAutonomieKm)
            .putInt("joursSansPlein", r.joursSansPlein)
            .putInt("theme", r.theme)
            .putBoolean("premierLancementFait", r.premierLancementFait)
            .apply()
        etat.value = r
    }

    val actuel: Reglages get() = etat.value
}
