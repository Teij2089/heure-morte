# Mes Pleins : application Android (Kotlin + Jetpack Compose)

Suivi de consommation réelle et comparateur de prix carburant, 100 % local.
**Guide pour l'utilisateur : [GUIDE-UTILISATION.md](GUIDE-UTILISATION.md).**

## Compiler

Prérequis : JDK 17 ou plus, SDK Android (plateforme 35). Android Studio les fournit.

```bash
./gradlew testDebugUnitTest   # tests des calculs
./gradlew assembleDebug       # app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease     # signé avec la clé de débogage (à remplacer avant toute publication)
```

Si Gradle ne trouve pas le SDK, créez `local.properties` avec `sdk.dir=/chemin/vers/Android/Sdk` (Android Studio le fait tout seul).

## Technique

| | |
|---|---|
| Langage / UI | Kotlin 2.0, Jetpack Compose (Material 3), Navigation Compose |
| Données | Room (SQLite) : tables `voitures`, `pleins`, `stations`, `prix` ; réglages en SharedPreferences |
| Graphiques | dessinés sur `Canvas`, sans bibliothèque externe |
| Rappels | WorkManager, vérification locale toutes les 12 h |
| Widget | `AppWidgetProvider` + `RemoteViews` |
| Export | CSV (`;`, UTF-8 avec BOM), PDF (`android.graphics.pdf.PdfDocument`) |
| Sauvegarde | ZIP : `sauvegarde.json` (kotlinx.serialization) + `photos/` |
| Prix officiels | API Explore v2.1 de data.economie.gouv.fr, jeu « prix-des-carburants-en-france-flux-instantane-v2 », appelée seulement à la demande |
| minSdk / targetSdk | 26 / 35 |

Aucune dépendance de pub, d'analyse ou de crash-reporting. Permissions : `INTERNET` (prix officiels à la demande) et `POST_NOTIFICATIONS` (rappels). La sauvegarde cloud d'Android est désactivée (`allowBackup=false`, `data_extraction_rules.xml`).

## Arborescence

```
app/src/main/java/fr/mespleins/app/
  data/      Entités Room, DAO, dépôt, réglages, client des prix officiels
  domain/    Calculs.kt (conso, coûts, autonomie, alerte, comparateur, trajet) et Format.kt
  io/        Exports CSV/PDF, sauvegarde/restauration ZIP
  ui/        Écrans Compose
  widget/    Widget d'écran d'accueil
  work/      Rappels (WorkManager)
app/src/test/  Tests unitaires des calculs et de l'analyse des prix officiels
```

## Règles de calcul

- **Conso** : uniquement entre deux pleins complets. Litres de tous les pleins après le premier complet, jusqu'au suivant inclus (partiels compris), divisés par la distance, × 100. Les partiels qui précèdent le premier plein complet sont ignorés. Les pleins sont triés par kilométrage.
- **Moyennes** pondérées par la distance (et non moyenne des moyennes). « 3 derniers mois » = tronçons terminés dans les 91 derniers jours.
- **Coût au km** = coût des tronçons ÷ distance des tronçons.
- **Autonomie** : réservoir plein au dernier plein complet, on retire la conso des km parcourus et on ajoute les partiels suivants. Les km depuis le dernier plein viennent du relevé du compteur s'il existe, sinon du rythme moyen (km/jour).
- **Alerte** : dernier tronçon d'au moins 80 km, au moins +15 % par rapport aux 6 tronçons précédents, avec au moins 4 tronçons au total. Elle liste les explications notées par l'utilisateur et ne pose jamais de diagnostic.
- **Comparateur** : dernier prix de chaque station (60 jours au plus), coût = litres × prix + détour (km) × conso ÷ 100 × prix.
