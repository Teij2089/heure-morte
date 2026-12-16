package fr.mespleins.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

private val Clair = lightColorScheme(
    primary = Color(0xFFB34700),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFFFDBC9),
    onPrimaryContainer = Color(0xFF3A1300),
    secondary = Color(0xFF1E5AA8),
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFD6E3FF),
    onSecondaryContainer = Color(0xFF001B3E),
    tertiary = Color(0xFF2E7D32),
    tertiaryContainer = Color(0xFFC8E6C9),
    onTertiaryContainer = Color(0xFF0B2E0F),
    background = Color(0xFFF8F6F2),
    surface = Color(0xFFF8F6F2),
    surfaceVariant = Color(0xFFEDE6E1),
    surfaceContainer = Color(0xFFF1ECE7),
    errorContainer = Color(0xFFFFE0B2),
    onErrorContainer = Color(0xFF4A2800),
)

private val Sombre = darkColorScheme(
    primary = Color(0xFFFFA366),
    onPrimary = Color(0xFF4F1C00),
    primaryContainer = Color(0xFF6E2C00),
    onPrimaryContainer = Color(0xFFFFDBC9),
    secondary = Color(0xFFA8C8FF),
    onSecondary = Color(0xFF002F65),
    secondaryContainer = Color(0xFF12447F),
    onSecondaryContainer = Color(0xFFD6E3FF),
    tertiary = Color(0xFF81C784),
    tertiaryContainer = Color(0xFF1B4D1E),
    onTertiaryContainer = Color(0xFFC8E6C9),
    background = Color(0xFF121212),
    surface = Color(0xFF121212),
    surfaceVariant = Color(0xFF2B2622),
    surfaceContainer = Color(0xFF1E1B19),
    errorContainer = Color(0xFF5A3A00),
    onErrorContainer = Color(0xFFFFE0B2),
)

private val base = Typography()
private val Typo = Typography(
    headlineMedium = base.headlineMedium.copy(fontWeight = FontWeight.Bold),
    titleLarge = base.titleLarge.copy(fontWeight = FontWeight.Bold, fontSize = 24.sp),
    titleMedium = base.titleMedium.copy(fontWeight = FontWeight.SemiBold, fontSize = 19.sp),
    bodyLarge = base.bodyLarge.copy(fontSize = 18.sp),
    bodyMedium = base.bodyMedium.copy(fontSize = 16.sp),
    labelLarge = base.labelLarge.copy(fontSize = 17.sp, fontWeight = FontWeight.SemiBold),
)

val GrosChiffre = TextStyle(fontSize = 34.sp, fontWeight = FontWeight.Bold)

@Composable
fun ThemeMesPleins(theme: Int, contenu: @Composable () -> Unit) {
    val sombre = when (theme) { 1 -> false; 2 -> true; else -> isSystemInDarkTheme() }
    MaterialTheme(colorScheme = if (sombre) Sombre else Clair, typography = Typo, content = contenu)
}
