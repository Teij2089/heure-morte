package fr.mespleins.app.domain

import fr.mespleins.app.data.Plein
import java.text.Normalizer
import java.text.NumberFormat
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.time.format.TextStyle
import java.util.Locale

object Format {
    val fr: Locale = Locale.FRANCE
    private val dateCourte = DateTimeFormatter.ofPattern("dd/MM/yyyy", fr)
    private val dateLongue = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", fr)

    private fun nf(dec: Int) = NumberFormat.getNumberInstance(fr).apply {
        minimumFractionDigits = dec; maximumFractionDigits = dec
    }

    fun nombre(v: Double, dec: Int = 1): String = nf(dec).format(v).replace(' ', ' ').replace(' ', ' ')
    fun euros(v: Double): String = nombre(v, 2) + " €"
    fun eurosRond(v: Double): String = nombre(v, 0) + " €"
    fun prixLitre(v: Double): String = nombre(v, 3) + " €/L"
    fun conso(v: Double?): String = v?.let { nombre(it, 1) + " L/100" } ?: "—"
    fun km(v: Double): String = nombre(v, 0) + " km"
    fun litres(v: Double): String = nombre(v, 2) + " L"
    fun centimesKm(v: Double?): String = v?.let { nombre(it * 100, 1) + " c€/km" } ?: "—"
    fun pourcent(v: Double): String = nombre(v * 100, 0) + " %"

    fun date(jour: Long): String = LocalDate.ofEpochDay(jour).format(dateCourte)
    fun dateLongue(jour: Long): String = LocalDate.ofEpochDay(jour).format(dateLongue).replaceFirstChar { it.uppercase(fr) }
    fun mois(m: YearMonth): String = m.month.getDisplayName(TextStyle.FULL, fr).replaceFirstChar { it.uppercase(fr) } + " " + m.year
    fun moisCourt(m: YearMonth): String = m.month.getDisplayName(TextStyle.SHORT, fr).trimEnd('.')

    fun ilYA(jours: Long): String = when {
        jours <= 0 -> "aujourd'hui"
        jours == 1L -> "hier"
        jours < 30 -> "il y a $jours jours"
        jours < 60 -> "il y a 1 mois"
        else -> "il y a ${jours / 30} mois"
    }

    /** Lit un nombre tapé à la française (virgule ou point). */
    fun lire(s: String): Double? = s.trim().replace(" ", "").replace(' ', ' ').replace(" ", "").replace(',', '.').toDoubleOrNull()

    /** Minuscule sans accents, pour la recherche. */
    fun normaliser(s: String): String =
        Normalizer.normalize(s.lowercase(fr), Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "")

    /** Texte sur lequel porte la recherche dans l'historique : station, note, date et mois en toutes lettres. */
    fun texteRecherche(p: Plein): String {
        val d = LocalDate.ofEpochDay(p.jour)
        val m = YearMonth.from(d)
        return normaliser(
            listOf(
                p.stationNom, p.note, mois(m), date(p.jour),
                "%02d/%d".format(m.monthValue, m.year), "%d-%02d".format(m.year, m.monthValue),
                p.carburant.libelle, p.carburant.court,
            ).joinToString(" ")
        )
    }

    fun correspond(p: Plein, requete: String): Boolean {
        val mots = normaliser(requete).split(Regex("\\s+")).filter { it.isNotBlank() }
        if (mots.isEmpty()) return true
        val t = texteRecherche(p)
        return mots.all { t.contains(it) }
    }
}
