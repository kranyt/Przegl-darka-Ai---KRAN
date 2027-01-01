package pl.kran.blokada

import org.junit.Assert.*
import org.junit.Test

class SessionTest {
    private val s = Session()
    private val locked = setOf("a", "b")
    private fun show(t: Long, vararg v: String) = s.update(v.toSet(), locked, t)

    @Test fun lockedUntilUnlocked() {
        assertEquals("a", show(0, "a"))
        s.unlock("a", 10)
        assertNull(show(20, "a"))
        assertNull(show(20, "other"))
    }

    @Test fun returnWithin40sIsFreeAndRestartsTimer() {
        s.unlock("a", 0)
        show(0, "a")
        show(100_000)                       // długo na ekranie, dopiero teraz wyjście
        assertNull(show(110_000, "a"))      // po 10 s
        show(200_000)
        assertNull(show(240_000, "a"))      // równo 40 s
        show(300_000)
        assertEquals("a", show(340_001, "a"))
    }

    @Test fun eventsWhileAwayDoNotExtendGrace() {
        s.unlock("a", 0)
        show(0, "a")
        show(1_000, "other")
        show(30_000, "other")
        assertEquals("a", show(41_001, "a"))
    }

    @Test fun appsAreIndependent() {
        s.unlock("a", 0)
        show(0, "a")
        assertEquals("b", show(10, "b"))
        assertEquals("b", show(20, "a", "b"))
    }

    @Test fun pinGuardBlocksAfterFiveErrors() {
        val g = PinGuard("9876")
        assertTrue(g.check("9876", 0))
        repeat(5) { assertFalse(g.check("0000", 0)) }
        assertFalse(g.check("9876", 29_999))
        assertTrue(g.check("9876", 30_000))
    }
}
