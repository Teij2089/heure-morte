package fr.mespleins.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import fr.mespleins.app.MainActivity
import fr.mespleins.app.R
import fr.mespleins.app.data.AppDatabase
import fr.mespleins.app.data.DepotReglages
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.time.LocalDate

/** Widget d'écran d'accueil : conso moyenne et dernier prix payé de la voiture courante. */
class ConsoWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val pending = goAsync()
        portee.launch {
            try { majTous(context.applicationContext, manager, ids) } finally { pending.finish() }
        }
    }

    companion object {
        private val portee = CoroutineScope(SupervisorJob() + Dispatchers.IO)

        fun rafraichir(context: Context) {
            val mgr = AppWidgetManager.getInstance(context)
            val ids = mgr.getAppWidgetIds(ComponentName(context, ConsoWidgetProvider::class.java))
            if (ids.isEmpty()) return
            portee.launch { majTous(context.applicationContext, mgr, ids) }
        }

        private suspend fun majTous(context: Context, mgr: AppWidgetManager, ids: IntArray) {
            val db = AppDatabase.get(context)
            val reglages = DepotReglages(context).actuel
            val voitures = db.voitures().liste()
            val v = voitures.firstOrNull { it.id == reglages.voitureCourante } ?: voitures.firstOrNull()
            val vues = RemoteViews(context.packageName, R.layout.widget_conso)
            if (v == null) {
                vues.setTextViewText(R.id.widget_car, "Mes Pleins")
                vues.setTextViewText(R.id.widget_conso, "Aucune voiture")
                vues.setTextViewText(R.id.widget_prix, "")
            } else {
                val pv = db.pleins().liste().filter { it.voitureId == v.id }
                val tr = Calculs.troncons(pv)
                val conso = Calculs.consoRecente(tr, LocalDate.now()) ?: Calculs.consoMoyenne(tr)
                val dernier = pv.maxByOrNull { it.jour * 10_000_000 + it.km.toLong() }
                vues.setTextViewText(R.id.widget_car, v.nom)
                vues.setTextViewText(R.id.widget_conso, conso?.let { Format.nombre(it, 1) + " L/100 km" } ?: "Conso : 2 pleins complets requis")
                vues.setTextViewText(
                    R.id.widget_prix,
                    dernier?.let { "Dernier prix : ${Format.prixLitre(it.prixLitre)} (${Format.date(it.jour)})" } ?: "Aucun plein noté",
                )
            }
            val intent = PendingIntent.getActivity(
                context, 0, Intent(context, MainActivity::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            vues.setOnClickPendingIntent(R.id.widget_root, intent)
            ids.forEach { mgr.updateAppWidget(it, vues) }
        }
    }
}
