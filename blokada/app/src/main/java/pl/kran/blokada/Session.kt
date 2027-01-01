package pl.kran.blokada

/**
 * Pamięta, które aplikacje są odblokowane. Aplikacja zostaje odblokowana, dopóki jest
 * na ekranie, i jeszcze [GRACE_MS] po wyjściu z niej. Czas liczony jest osobno dla każdej.
 */
class Session {
    /** Pakiet -> chwila wyjścia, albo null, gdy aplikacja jest teraz na ekranie. */
    private val unlocked = HashMap<String, Long?>()

    fun unlock(pkg: String, now: Long) {
        unlocked[pkg] = now
    }

    /** Zgłasza, co jest na ekranie. Zwraca pierwszą aplikację, którą trzeba zablokować. */
    fun update(visible: Set<String>, locked: Set<String>, now: Long): String? {
        val it = unlocked.entries.iterator()
        while (it.hasNext()) {
            val e = it.next()
            val left = e.value
            when {
                left != null && now - left > GRACE_MS -> it.remove()
                e.key in visible -> e.setValue(null)
                left == null -> e.setValue(now)
            }
        }
        return visible.firstOrNull { it in locked && it !in unlocked }
    }

    companion object {
        const val GRACE_MS = 40_000L
    }
}

/** Po [MAX] błędnych PIN-ach z rzędu wpisywanie jest wstrzymane na [WAIT_MS]. */
class PinGuard(private val pin: String) {
    private var wrong = 0
    private var blockedUntil = 0L

    fun waitMs(now: Long) = (blockedUntil - now).coerceAtLeast(0)

    fun check(entered: String, now: Long): Boolean {
        if (waitMs(now) > 0) return false
        if (entered == pin) {
            wrong = 0
            return true
        }
        if (++wrong >= MAX) {
            wrong = 0
            blockedUntil = now + WAIT_MS
        }
        return false
    }

    companion object {
        const val MAX = 5
        const val WAIT_MS = 30_000L
    }
}
