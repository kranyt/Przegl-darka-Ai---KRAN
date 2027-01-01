package pl.kran.blokada

import org.junit.Assert.assertEquals
import org.junit.Test

class ForegroundTest {
    private val f = Foreground("home")

    @Test fun followsResumeAndPause() {
        f.event(1, "a", "A"); assertEquals(setOf("a"), f.packages)
        f.event(2, "a", "A"); f.event(1, "home", "H"); assertEquals(setOf("home"), f.packages)
    }

    @Test fun splitScreenKeepsBoth() {
        f.event(1, "a", "A"); f.event(1, "b", "B"); assertEquals(setOf("a", "b"), f.packages)
    }

    @Test fun homeClearsLeftovers() {
        f.event(1, "a", "A"); f.event(1, "home", "H"); assertEquals(setOf("home"), f.packages)
    }

    @Test fun replayGivesSameResult() {
        repeat(2) { f.event(1, "a", "A1"); f.event(2, "a", "A1"); f.event(1, "a", "A2"); f.event(23, "a", "A1") }
        assertEquals(setOf("a"), f.packages)
        f.event(24, "a", "A2"); assertEquals(emptySet<String>(), f.packages)
    }
}
