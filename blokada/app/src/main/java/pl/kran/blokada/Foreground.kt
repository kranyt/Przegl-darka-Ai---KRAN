package pl.kran.blokada

/** Odtwarza z dziennika użycia, które aplikacje są teraz na ekranie. */
class Foreground(private val home: String?) {
    private val resumed = LinkedHashMap<String, String>()

    val packages: Set<String> get() = resumed.values.toSet()

    /** Można bezpiecznie podać te same zdarzenia drugi raz: liczy się ostatnie dla danego ekranu. */
    fun event(type: Int, pkg: String, activity: String?) {
        val key = "$pkg/$activity"
        when (type) {
            RESUMED -> {
                if (pkg == home) resumed.clear() // pulpit zajmuje cały ekran
                resumed[key] = pkg
            }
            PAUSED, STOPPED, DESTROYED -> resumed.remove(key)
        }
    }

    companion object {
        // Wartości z UsageEvents.Event; DESTROYED nie ma publicznej stałej.
        const val RESUMED = 1
        const val PAUSED = 2
        const val STOPPED = 23
        const val DESTROYED = 24
    }
}
