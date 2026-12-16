package fr.mespleins.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import fr.mespleins.app.data.AppDatabase
import fr.mespleins.app.data.DepotReglages
import fr.mespleins.app.data.Depot
import fr.mespleins.app.work.RappelWorker

class MesPleinsApp : Application() {
    lateinit var depot: Depot
        private set

    override fun onCreate() {
        super.onCreate()
        depot = Depot(this, AppDatabase.get(this), DepotReglages(this))
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(RappelWorker.CANAL, "Rappels carburant", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "Réservoir estimé bas, plein non noté depuis longtemps"
            }
        )
        RappelWorker.planifier(this)
    }
}
