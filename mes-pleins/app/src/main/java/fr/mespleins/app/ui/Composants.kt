package fr.mespleins.app.ui

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.mespleins.app.data.Voiture
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/** Gros bouton principal (au moins 64 dp de haut, facile à toucher d'une main). */
@Composable
fun GrosBouton(texte: String, icone: ImageVector? = null, modifier: Modifier = Modifier, actif: Boolean = true, onClick: () -> Unit) {
    Button(
        onClick = onClick, enabled = actif,
        modifier = modifier.fillMaxWidth().heightIn(min = 64.dp),
        shape = RoundedCornerShape(18.dp),
    ) {
        if (icone != null) { Icon(icone, null, Modifier.size(28.dp)); Spacer(Modifier.width(10.dp)) }
        Text(texte, style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
fun BoutonSecondaire(texte: String, icone: ImageVector? = null, modifier: Modifier = Modifier, onClick: () -> Unit) {
    OutlinedButton(onClick = onClick, modifier = modifier.fillMaxWidth().heightIn(min = 56.dp), shape = RoundedCornerShape(16.dp)) {
        if (icone != null) { Icon(icone, null, Modifier.size(24.dp)); Spacer(Modifier.width(8.dp)) }
        Text(texte, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun Carte(
    modifier: Modifier = Modifier,
    couleur: Color = MaterialTheme.colorScheme.surfaceContainer,
    onClick: (() -> Unit)? = null,
    contenu: @Composable ColumnScope.() -> Unit,
) {
    val m = modifier.fillMaxWidth()
    val colors = CardDefaults.cardColors(containerColor = couleur)
    if (onClick != null) {
        Card(onClick = onClick, modifier = m, shape = RoundedCornerShape(20.dp), colors = colors) {
            Column(Modifier.padding(18.dp), content = contenu)
        }
    } else {
        Card(modifier = m, shape = RoundedCornerShape(20.dp), colors = colors) {
            Column(Modifier.padding(18.dp), content = contenu)
        }
    }
}

@Composable
fun Etiquette(texte: String) =
    Text(texte, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)

@Composable
fun Valeur(texte: String, style: TextStyle = GrosChiffre, couleur: Color = Color.Unspecified) =
    Text(texte, style = style, color = couleur)

@Composable
fun Titre(texte: String, modifier: Modifier = Modifier) =
    Text(texte, style = MaterialTheme.typography.titleLarge, modifier = modifier.padding(vertical = 4.dp))

/** Champ numérique à la française : accepte virgule et point. */
@Composable
fun ChampNombre(
    valeur: String, onChange: (String) -> Unit, label: String, suffixe: String = "",
    modifier: Modifier = Modifier, decimal: Boolean = true, erreur: String? = null,
) {
    OutlinedTextField(
        value = valeur,
        onValueChange = { s -> onChange(s.filter { it.isDigit() || it == ',' || it == '.' }) },
        label = { Text(label) },
        suffix = if (suffixe.isNotEmpty()) ({ Text(suffixe) }) else null,
        singleLine = true,
        isError = erreur != null,
        supportingText = erreur?.let { { Text(it) } },
        textStyle = MaterialTheme.typography.titleMedium,
        keyboardOptions = KeyboardOptions(keyboardType = if (decimal) KeyboardType.Decimal else KeyboardType.Number),
        modifier = modifier.fillMaxWidth(),
    )
}

@Composable
fun PastilleCouleur(couleur: Int, taille: Dp = 14.dp) {
    Box(Modifier.size(taille).clip(CircleShape).background(if (couleur == 0) MaterialTheme.colorScheme.primary else Color(couleur)))
}

/** Grosses puces pour choisir une voiture, sur plusieurs lignes : toutes restent visibles. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ChoixVoiture(voitures: List<Voiture>, choisie: Long?, avecToutes: Boolean = false, onChoix: (Long?) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        if (avecToutes) {
            FilterChip(selected = choisie == null, onClick = { onChoix(null) },
                label = { Text("Toutes", style = MaterialTheme.typography.labelLarge) }, modifier = Modifier.height(48.dp))
        }
        voitures.forEach { v ->
            FilterChip(
                selected = choisie == v.id, onClick = { onChoix(v.id) },
                leadingIcon = { PastilleCouleur(v.couleur) },
                label = { Text(v.nom, style = MaterialTheme.typography.labelLarge) },
                modifier = Modifier.height(48.dp),
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun <T> ChoixPuces(options: List<T>, libelle: (T) -> String, estChoisi: (T) -> Boolean, onClick: (T) -> Unit) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        options.forEach { o ->
            FilterChip(selected = estChoisi(o), onClick = { onClick(o) },
                label = { Text(libelle(o), style = MaterialTheme.typography.labelLarge) }, modifier = Modifier.height(48.dp))
        }
    }
}

/** Jauge horizontale avec texte. */
@Composable
fun Jauge(fraction: Float, couleur: Color = MaterialTheme.colorScheme.primary) {
    LinearProgressIndicator(
        progress = { fraction.coerceIn(0f, 1f) },
        modifier = Modifier.fillMaxWidth().height(14.dp).clip(RoundedCornerShape(7.dp)),
        color = couleur,
        trackColor = MaterialTheme.colorScheme.surfaceVariant,
        drawStopIndicator = {},
    )
}

@Composable
fun Confirmation(titre: String, texte: String, bouton: String = "Supprimer", onOui: () -> Unit, onNon: () -> Unit) {
    AlertDialog(
        onDismissRequest = onNon,
        title = { Text(titre) },
        text = { Text(texte) },
        confirmButton = { Button(onClick = onOui, colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)) { Text(bouton) } },
        dismissButton = { TextButton(onClick = onNon) { Text("Annuler") } },
    )
}

@Composable
fun Vide(texte: String) {
    Text(texte, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(16.dp))
}

// ---------------------------------------------------------------- Photos

@Composable
fun Miniature(fichier: File, taille: Dp, modifier: Modifier = Modifier) {
    var image by remember(fichier.path) { mutableStateOf<ImageBitmap?>(null) }
    LaunchedEffect(fichier.path) { image = withContext(Dispatchers.IO) { chargerImage(fichier, 400) }?.asImageBitmap() }
    Box(modifier.size(taille).clip(RoundedCornerShape(12.dp)).background(MaterialTheme.colorScheme.surfaceVariant)) {
        image?.let { Image(it, null, contentScale = ContentScale.Crop, modifier = Modifier.size(taille)) }
    }
}

fun chargerImage(f: File, cote: Int): Bitmap? {
    if (!f.exists()) return null
    val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(f.path, o)
    var s = 1
    while (o.outWidth / (s * 2) >= cote && o.outHeight / (s * 2) >= cote) s *= 2
    return BitmapFactory.decodeFile(f.path, BitmapFactory.Options().apply { inSampleSize = s })
}

// ---------------------------------------------------------------- Graphiques

data class Serie(val points: List<Pair<Float, Float>>, val couleur: Color, val pointilles: Boolean = false, val avecPoints: Boolean = true)

/**
 * Courbe simple dessinée sur un Canvas (pas de bibliothèque externe).
 * x et y libres ; [etiquetteX] sert pour les libellés en bas.
 */
@Composable
fun Courbe(series: List<Serie>, etiquetteX: (Float) -> String, etiquetteY: (Float) -> String, hauteur: Dp = 200.dp) {
    val mesure = rememberTextMeasurer()
    val texte = MaterialTheme.colorScheme.onSurfaceVariant
    val grille = MaterialTheme.colorScheme.outlineVariant
    val tous = series.flatMap { it.points }
    if (tous.isEmpty()) return
    Canvas(Modifier.fillMaxWidth().height(hauteur)) {
        val gauche = 48.dp.toPx(); val bas = 22.dp.toPx(); val haut = 8.dp.toPx()
        val l = size.width - gauche - 8.dp.toPx(); val h = size.height - bas - haut
        val minX = tous.minOf { it.first }; val maxX = tous.maxOf { it.first }
        var minY = tous.minOf { it.second }; var maxY = tous.maxOf { it.second }
        val marge = maxOf((maxY - minY) * 0.15f, kotlin.math.abs(maxY) * 0.03f, 0.01f); minY -= marge; maxY += marge
        if (minY < 0f && tous.all { it.second >= 0f }) minY = 0f
        fun px(x: Float) = gauche + if (maxX == minX) l / 2 else (x - minX) / (maxX - minX) * l
        fun py(y: Float) = haut + h - (y - minY) / (maxY - minY) * h
        val st = TextStyle(fontSize = 11.sp, color = texte)
        for (k in 0..3) {
            val v = minY + (maxY - minY) * k / 3
            drawLine(grille, Offset(gauche, py(v)), Offset(gauche + l, py(v)), 1f)
            drawText(mesure, etiquetteY(v), Offset(0f, py(v) - 8.dp.toPx()), st)
        }
        val xs = if (maxX == minX) listOf(minX) else listOf(minX, (minX + maxX) / 2, maxX)
        xs.forEachIndexed { i, x ->
            val r = mesure.measure(etiquetteX(x), st)
            val dx = when (i) { 0 -> 0f; xs.lastIndex -> -r.size.width.toFloat(); else -> -r.size.width / 2f }
            drawText(r, topLeft = Offset((px(x) + dx).coerceAtLeast(gauche - 10.dp.toPx()), haut + h + 4.dp.toPx()))
        }
        series.forEach { s ->
            if (s.points.isEmpty()) return@forEach
            val chemin = Path()
            s.points.forEachIndexed { i, (x, y) -> if (i == 0) chemin.moveTo(px(x), py(y)) else chemin.lineTo(px(x), py(y)) }
            drawPath(chemin, s.couleur, style = Stroke(width = 3.dp.toPx(), pathEffect = if (s.pointilles) PathEffect.dashPathEffect(floatArrayOf(14f, 10f)) else null))
            if (s.avecPoints) s.points.forEach { (x, y) -> drawCircle(s.couleur, 4.dp.toPx(), Offset(px(x), py(y))) }
        }
    }
}

/** Histogramme (dépenses par mois). */
@Composable
fun Barres(valeurs: List<Pair<String, Float>>, couleur: Color, etiquetteY: (Float) -> String, ligne: Float? = null, couleurLigne: Color = Color.Red, hauteur: Dp = 200.dp) {
    val mesure = rememberTextMeasurer()
    val texte = MaterialTheme.colorScheme.onSurfaceVariant
    val grille = MaterialTheme.colorScheme.outlineVariant
    if (valeurs.isEmpty()) return
    Canvas(Modifier.fillMaxWidth().height(hauteur)) {
        val gauche = 48.dp.toPx(); val bas = 22.dp.toPx(); val haut = 8.dp.toPx()
        val l = size.width - gauche - 4.dp.toPx(); val h = size.height - bas - haut
        val maxY = (listOfNotNull(valeurs.maxOf { it.second }, ligne).max() * 1.15f).coerceAtLeast(1f)
        fun py(y: Float) = haut + h - y / maxY * h
        val st = TextStyle(fontSize = 11.sp, color = texte)
        for (k in 0..3) {
            val v = maxY * k / 3
            drawLine(grille, Offset(gauche, py(v)), Offset(gauche + l, py(v)), 1f)
            drawText(mesure, etiquetteY(v), Offset(0f, py(v) - 8.dp.toPx()), st)
        }
        val pas = l / valeurs.size
        val largeur = pas * 0.65f
        var finDernier = -1f
        valeurs.forEachIndexed { i, (lib, v) ->
            val x = gauche + i * pas + (pas - largeur) / 2
            drawRoundRect(couleur, Offset(x, py(v)), Size(largeur, h + haut - py(v)), androidx.compose.ui.geometry.CornerRadius(6f, 6f))
            val r = mesure.measure(lib, st)
            val debut = x + largeur / 2 - r.size.width / 2
            if (debut > finDernier + 3.dp.toPx()) {
                drawText(r, topLeft = Offset(debut, haut + h + 4.dp.toPx()))
                finDernier = debut + r.size.width
            }
        }
        ligne?.let {
            drawLine(couleurLigne, Offset(gauche, py(it)), Offset(gauche + l, py(it)), 2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(14f, 10f)))
        }
    }
}

@Composable
fun Legende(vararg items: Pair<String, Color>) {
    Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
        items.forEach { (t, c) ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(12.dp).clip(CircleShape).background(c)); Spacer(Modifier.width(6.dp))
                Text(t, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}
