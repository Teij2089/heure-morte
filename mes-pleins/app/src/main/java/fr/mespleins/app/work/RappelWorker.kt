package fr.mespleins.app.work

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import fr.mespleins.app.MainActivity
import fr.mespleins.app.R
import fr.mespleins.app.data.AppDatabase
import fr.mespleins.app.data.DepotReglages
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format
import java.time.LocalDate
import java.util.concurrent.TimeUnit

/**
 * Vérification locale, deux fois par jour, sans réseau :
 *  - autonomie estimée sous le seuil (une seule fois par plein) ;
 *  - aucun plein noté depuis longtemps (au plus une fois par semaine).
 */
class RappelWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val ctx = applicationContext
        val reglages = DepotReglages(ctx).actuel
        if (!reglages.rappelsActifs) return Result.success()
        val db = AppDatabase.get(ctx)
        val prefs = ctx.getSharedPreferences("rappels", Context.MODE_PRIVATE)
        val aujourdHui = LocalDate.now()
        val pleins = db.pleins().liste()

        for (v in db.voitures().liste()) {
            val pv = pleins.filter { it.voitureId == v.id }
            val dernier = pv.maxByOrNull { it.km } ?: continue
            val est = Calculs.autonomie(v, pv, aujourdHui) ?: continue
            val cle = "autonomie_${v.id}"
            if (est.kmRestants < reglages.seuilAutonomieKm && prefs.getLong(cle, -1) != dernier.id) {
                notifier(ctx, (v.id * 2).toInt(), "${v.nom} : réservoir bientôt vide ?",
                    "Il resterait environ ${Format.km(est.kmRestants)} d'après votre conso moyenne (estimation).")
                prefs.edit().putLong(cle, dernier.id).apply()
            }
        }

        val dernierJour = pleins.maxOfOrNull { it.jour }
        if (dernierJour != null) {
            val ecart = aujourdHui.toEpochDay() - dernierJour
            val dejaNotifie = prefs.getLong("oubli", 0)
            if (ecart >= reglages.joursSansPlein && aujourdHui.toEpochDay() - dejaNotifie >= 7) {
                notifier(ctx, 1, "Un plein à noter ?", "Aucun plein noté depuis $ecart jours. Pensez à garder votre ticket !")
                prefs.edit().putLong("oubli", aujourdHui.toEpochDay()).apply()
            }
        }
        return Result.success()
    }

    companion object {
        const val CANAL = "rappels"

        fun planifier(context: Context) {
            val req = PeriodicWorkRequestBuilder<RappelWorker>(12, TimeUnit.HOURS).build()
            // Ne doit jamais empêcher l'appli de démarrer.
            runCatching {
                WorkManager.getInstance(context).enqueueUniquePeriodicWork("rappels", ExistingPeriodicWorkPolicy.KEEP, req)
            }
        }

        fun notifier(ctx: Context, id: Int, titre: String, texte: String) {
            if (Build.VERSION.SDK_INT >= 33 &&
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) return
            val pi = PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
            val n = NotificationCompat.Builder(ctx, CANAL)
                .setSmallIcon(R.drawable.ic_launcher_foreground)
                .setContentTitle(titre)
                .setContentText(texte)
                .setStyle(NotificationCompat.BigTextStyle().bigText(texte))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .build()
            NotificationManagerCompat.from(ctx).notify(id, n)
        }
    }
}
