package fr.mespleins.app.io

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import fr.mespleins.app.data.Donnees
import fr.mespleins.app.data.Plein
import fr.mespleins.app.domain.Calculs
import fr.mespleins.app.domain.Format
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.time.LocalDate

object Exports {

    private fun csvCase(s: String): String =
        if (s.contains(';') || s.contains('"') || s.contains('\n')) "\"" + s.replace("\"", "\"\"") + "\"" else s

    /** CSV séparé par des points-virgules (ouvre directement dans Excel / LibreOffice en français). */
    fun csv(d: Donnees, voitureId: Long?): String {
        val sb = StringBuilder("\uFEFF")
        sb.append(listOf("Voiture", "Date", "Kilométrage", "Litres", "Prix au litre (€)", "Montant (€)", "Carburant", "Plein", "Station", "Conso depuis le plein complet précédent (L/100)", "Trajets", "Conduite", "Chargée", "Remorque", "Note", "Photos").joinToString(";")).append("\r\n")
        val voitures = d.voitures.filter { voitureId == null || it.id == voitureId }
        for (v in voitures) {
            val pv = Calculs.trier(d.pleinsDe(v.id))
            val consoParPlein = Calculs.troncons(pv).associate { it.arrivee.id to it.conso }
            for (p in pv) {
                sb.append(
                    listOf(
                        v.nom, Format.date(p.jour), Format.nombre(p.km, 0), Format.nombre(p.litres, 2),
                        Format.nombre(p.prixLitre, 3), Format.nombre(p.montant, 2), p.carburant.libelle,
                        if (p.complet) "complet" else "partiel", p.stationNom,
                        consoParPlein[p.id]?.let { Format.nombre(it, 2) } ?: "",
                        p.typesTrajet.joinToString(", ") { it.libelle }, p.conduite?.libelle ?: "",
                        if (p.charge) "oui" else "", if (p.remorque) "oui" else "", p.note,
                        p.listePhotos.size.takeIf { it > 0 }?.toString() ?: "",
                    ).joinToString(";") { csvCase(it) }
                ).append("\r\n")
            }
        }
        return sb.toString()
    }

    suspend fun ecrireCsv(context: Context, uri: Uri, d: Donnees, voitureId: Long?) = withContext(Dispatchers.IO) {
        context.contentResolver.openOutputStream(uri)!!.use { it.write(csv(d, voitureId).toByteArray(Charsets.UTF_8)) }
    }

    /**
     * Rapport PDF A4 : résumé par voiture (conso, coût au km, total) puis historique détaillé.
     * Si [avecPhotos], les photos (tickets, compteur) sont ajoutées en annexe.
     */
    suspend fun ecrirePdf(context: Context, uri: Uri, d: Donnees, voitureId: Long?, dossierPhotos: File, avecPhotos: Boolean) = withContext(Dispatchers.IO) {
        val doc = PdfDocument()
        val L = 595; val H = 842; val marge = 40f
        val titre = Paint().apply { textSize = 18f; typeface = Typeface.DEFAULT_BOLD; isAntiAlias = true }
        val sous = Paint().apply { textSize = 13f; typeface = Typeface.DEFAULT_BOLD; isAntiAlias = true }
        val txt = Paint().apply { textSize = 9.5f; isAntiAlias = true }
        val gris = Paint().apply { textSize = 8f; color = 0xFF666666.toInt(); isAntiAlias = true }
        var numPage = 0
        var page: PdfDocument.Page? = null
        var y = 0f

        fun nouvellePage() {
            page?.let { doc.finishPage(it) }
            numPage++
            page = doc.startPage(PdfDocument.PageInfo.Builder(L, H, numPage).create())
            y = marge
            page!!.canvas.drawText("Mes Pleins — page $numPage — édité le ${Format.date(LocalDate.now().toEpochDay())}", marge, H - 20f, gris)
        }
        fun ligne(texte: String, p: Paint, h: Float = p.textSize + 5f) {
            if (y + h > H - 40f) nouvellePage()
            y += h
            page!!.canvas.drawText(texte, marge, y, p)
        }
        fun colonnes(valeurs: List<String>, xs: List<Float>, p: Paint) {
            if (y + 14f > H - 40f) nouvellePage()
            y += 13f
            valeurs.forEachIndexed { i, s -> page!!.canvas.drawText(s.take(if (i == valeurs.lastIndex) 40 else 22), xs[i], y, p) }
        }

        nouvellePage()
        ligne("Historique carburant", titre, 22f)
        ligne("Pleins notés au fil de l'eau dans l'application Mes Pleins.", gris)
        val voitures = d.voitures.filter { voitureId == null || it.id == voitureId }
        val xs = listOf(marge, 100f, 165f, 215f, 265f, 320f, 360f, 410f)
        for (v in voitures) {
            val pv = Calculs.trier(d.pleinsDe(v.id))
            val tr = Calculs.troncons(pv)
            val consoParPlein = tr.associate { it.arrivee.id to it.conso }
            y += 10f
            ligne("${v.nom}${if (v.modele.isNotBlank()) " — ${v.modele}" else ""}", sous, 20f)
            if (pv.isEmpty()) { ligne("Aucun plein noté.", txt); continue }
            ligne("Période : ${Format.date(pv.first().jour)} → ${Format.date(pv.last().jour)}   •   Compteur : ${Format.km(pv.first().km)} → ${Format.km(pv.last().km)}", txt)
            ligne("Consommation moyenne réelle : ${Format.conso(Calculs.consoMoyenne(tr))} km   •   Coût carburant : ${Format.centimesKm(Calculs.coutAuKm(tr))}", txt)
            ligne("Nombre de pleins : ${pv.size}   •   Total dépensé : ${Format.euros(Calculs.total(pv))}   •   Litres : ${Format.litres(pv.sumOf { it.litres })}", txt)
            y += 6f
            colonnes(listOf("Date", "Km", "Litres", "€/L", "Montant", "Type", "L/100", "Station / note"), xs, sous.apply { textSize = 9f })
            sous.textSize = 13f
            for (p in pv) {
                colonnes(
                    listOf(
                        Format.date(p.jour), Format.nombre(p.km, 0), Format.nombre(p.litres, 2), Format.nombre(p.prixLitre, 3),
                        Format.nombre(p.montant, 2), if (p.complet) "complet" else "partiel",
                        consoParPlein[p.id]?.let { Format.nombre(it, 1) } ?: "",
                        listOf(p.stationNom, p.note).filter { it.isNotBlank() }.joinToString(" — "),
                    ), xs, txt,
                )
            }
        }

        if (avecPhotos) {
            val avec = d.pleins.filter { (voitureId == null || it.voitureId == voitureId) && it.listePhotos.isNotEmpty() }
                .sortedBy { it.jour }
            for (p in avec) for (nom in p.listePhotos) {
                val f = File(dossierPhotos, nom)
                if (!f.exists()) continue
                val opts = BitmapFactory.Options().apply { inSampleSize = 4 }
                val bmp = BitmapFactory.decodeFile(f.path, opts) ?: continue
                nouvellePage()
                ligne("${d.voiture(p.voitureId)?.nom ?: ""} — plein du ${Format.date(p.jour)} — ${Format.km(p.km)}", sous, 20f)
                val maxL = L - 2 * marge; val maxH = H - y - 70f
                val ratio = minOf(maxL / bmp.width, maxH / bmp.height)
                val w = (bmp.width * ratio).toInt(); val h = (bmp.height * ratio).toInt()
                page!!.canvas.drawBitmap(bmp, null, Rect(marge.toInt(), (y + 10).toInt(), marge.toInt() + w, (y + 10).toInt() + h), null)
                bmp.recycle()
            }
        }
        page?.let { doc.finishPage(it) }
        context.contentResolver.openOutputStream(uri)!!.use { doc.writeTo(it) }
        doc.close()
    }

    fun nomFichier(prefixe: String, ext: String) = "$prefixe-${LocalDate.now()}.$ext"

    @Suppress("unused")
    private fun Plein.resume() = "${Format.date(jour)} ${Format.km(km)}"
}
