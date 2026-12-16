package fr.mespleins.app.ui

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.LocalGasStation
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Today
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import fr.mespleins.app.data.Donnees

private data class Onglet(val route: String, val titre: String, val icone: ImageVector)

private val onglets = listOf(
    Onglet("aujourdhui", "Aujourd'hui", Icons.Filled.Today),
    Onglet("pleins", "Pleins", Icons.Filled.ReceiptLong),
    Onglet("stats", "Stats", Icons.Filled.BarChart),
    Onglet("stations", "Stations", Icons.Filled.LocalGasStation),
    Onglet("plus", "Plus", Icons.Filled.Menu),
)

private val titres = mapOf(
    "plein" to "Plein", "voitures" to "Mes voitures", "voiture" to "Voiture",
    "station" to "Station", "stationEdit" to "Station", "officiel" to "Prix officiels",
    "trajet" to "Calculateur de trajet", "reglages" to "Budget et rappels", "donnees" to "Export et sauvegarde",
    "photo" to "Photo", "apropos" to "À propos",
)

/** Actions de navigation partagées par les écrans. */
class Nav(val c: NavHostController) {
    fun plein(id: Long = 0, voiture: Long = 0) = c.navigate("plein/$id?voiture=$voiture")
    fun voiture(id: Long = 0) = c.navigate("voiture/$id")
    fun station(id: Long) = c.navigate("station/$id")
    fun stationEdit(id: Long = 0) = c.navigate("stationEdit/$id")
    fun vers(route: String) = c.navigate(route)
    fun photo(nom: String) = c.navigate("photo/$nom")
    fun retour() { c.popBackStack() }
    fun onglet(route: String) = c.navigate(route) {
        popUpTo("aujourdhui") { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AppMesPleins(vm: MainViewModel) {
    val d by vm.donnees.collectAsStateWithLifecycle()
    ThemeMesPleins(d.reglages.theme) {
        val controleur = rememberNavController()
        val nav = remember(controleur) { Nav(controleur) }
        val snack = remember { SnackbarHostState() }
        LaunchedEffect(Unit) { vm.messages.collect { snack.showSnackbar(it) } }
        val entree by controleur.currentBackStackEntryAsState()
        val route = entree?.destination?.route?.substringBefore('/')?.substringBefore('?') ?: "aujourdhui"
        val estOnglet = onglets.any { it.route == route }

        Scaffold(
            topBar = {
                if (!estOnglet) TopAppBar(
                    title = { Text(titres[route] ?: "") },
                    navigationIcon = { IconButton(onClick = { nav.retour() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Retour") } },
                )
            },
            bottomBar = {
                if (estOnglet) NavigationBar {
                    onglets.forEach { o ->
                        NavigationBarItem(
                            selected = route == o.route,
                            onClick = { nav.onglet(o.route) },
                            icon = { Icon(o.icone, null) },
                            label = { Text(o.titre) },
                        )
                    }
                }
            },
            snackbarHost = { SnackbarHost(snack) },
        ) { pad ->
            Hote(controleur, nav, vm, d, pad)
        }
    }
}

@Composable
private fun Hote(c: NavHostController, nav: Nav, vm: MainViewModel, d: Donnees, pad: PaddingValues) {
    NavHost(c, startDestination = "aujourdhui", modifier = Modifier.padding(pad)) {
        composable("aujourdhui") { EcranAujourdhui(vm, nav, d) }
        composable("pleins") { EcranHistorique(vm, nav, d) }
        composable("stats") { EcranStats(nav, d) }
        composable("stations") { EcranStations(vm, nav, d) }
        composable("plus") { EcranPlus(nav) }
        composable(
            "plein/{id}?voiture={voiture}",
            arguments = listOf(navArgument("id") { type = NavType.LongType }, navArgument("voiture") { type = NavType.LongType; defaultValue = 0L }),
        ) { e -> EcranPlein(vm, nav, d, e.arguments!!.getLong("id"), e.arguments!!.getLong("voiture")) }
        composable("voitures") { EcranVoitures(vm, nav, d) }
        composable("voiture/{id}", arguments = listOf(navArgument("id") { type = NavType.LongType })) { e ->
            EcranVoiture(vm, nav, d, e.arguments!!.getLong("id"))
        }
        composable("station/{id}", arguments = listOf(navArgument("id") { type = NavType.LongType })) { e ->
            EcranStation(vm, nav, d, e.arguments!!.getLong("id"))
        }
        composable("stationEdit/{id}", arguments = listOf(navArgument("id") { type = NavType.LongType })) { e ->
            EcranStationEdit(vm, nav, d, e.arguments!!.getLong("id"))
        }
        composable("officiel") { EcranPrixOfficiels(vm, nav, d) }
        composable("trajet") { EcranTrajet(d) }
        composable("reglages") { EcranReglages(vm, d) }
        composable("donnees") { EcranDonnees(vm, d) }
        composable("apropos") { EcranAPropos() }
        composable("photo/{nom}") { e -> EcranPhoto(vm, e.arguments!!.getString("nom") ?: "") }
    }
}
