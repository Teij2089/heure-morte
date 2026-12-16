package fr.mespleins.app.ui

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import fr.mespleins.app.data.Depot
import fr.mespleins.app.data.Donnees
import fr.mespleins.app.data.Plein
import fr.mespleins.app.data.PrixStation
import fr.mespleins.app.data.Reglages
import fr.mespleins.app.data.Station
import fr.mespleins.app.data.Voiture
import fr.mespleins.app.widget.ConsoWidgetProvider
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class MainViewModel(val depot: Depot, private val appContexte: Context) : ViewModel() {

    val donnees: StateFlow<Donnees> = depot.donnees
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), Donnees())

    private val _messages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    /** Messages courts affichés en bas de l'écran. */
    val messages: SharedFlow<String> = _messages

    init {
        viewModelScope.launch { depot.initialiserSiBesoin() }
    }

    fun message(m: String) { _messages.tryEmit(m) }

    fun lancer(bloc: suspend () -> Unit) {
        viewModelScope.launch {
            try { bloc() } catch (e: Exception) { message("Erreur : ${e.message ?: e.javaClass.simpleName}") }
        }
    }

    fun enregistrerPlein(p: Plein, memoriserPrix: Boolean) = lancer {
        depot.enregistrerPlein(p, memoriserPrix)
        message(if (p.id == 0L) "Plein enregistré" else "Plein modifié")
    }
    fun supprimerPlein(p: Plein) = lancer { depot.supprimerPlein(p); message("Plein supprimé") }

    fun enregistrerVoiture(v: Voiture) = lancer { depot.enregistrerVoiture(v); message("Voiture enregistrée") }
    fun supprimerVoiture(v: Voiture) = lancer { depot.supprimerVoiture(v); message("${v.nom} supprimée") }
    fun noterReleve(v: Voiture, km: Double) = lancer { depot.noterReleve(v, km); message("Compteur noté") }

    fun enregistrerStation(s: Station, apres: (Long) -> Unit = {}) = lancer { apres(depot.enregistrerStation(s)) }
    fun supprimerStation(s: Station) = lancer { depot.supprimerStation(s); message("Station supprimée") }
    fun ajouterPrix(p: PrixStation) = lancer { depot.ajouterPrix(p); message("Prix enregistré") }
    fun supprimerPrix(p: PrixStation) = lancer { depot.supprimerPrix(p) }

    fun reglages(transfo: (Reglages) -> Reglages) {
        depot.reglages.maj(transfo)
        ConsoWidgetProvider.rafraichir(appContexte)
    }

    class Fabrique(private val depot: Depot, private val ctx: Context) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T = MainViewModel(depot, ctx.applicationContext) as T
    }
}
