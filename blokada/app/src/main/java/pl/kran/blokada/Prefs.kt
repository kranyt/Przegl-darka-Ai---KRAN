package pl.kran.blokada

import android.content.Context

object Prefs {
    private var cache: Set<String>? = null

    private fun prefs(c: Context) = c.getSharedPreferences("blokada", Context.MODE_PRIVATE)

    fun locked(c: Context): Set<String> =
        cache ?: prefs(c).getStringSet("locked", emptySet())!!.toSet().also { cache = it }

    fun setLocked(c: Context, value: Set<String>) {
        cache = value.toSet()
        prefs(c).edit().putStringSet("locked", cache).apply()
    }
}
