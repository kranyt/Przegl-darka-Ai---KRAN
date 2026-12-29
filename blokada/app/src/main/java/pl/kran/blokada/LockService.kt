package pl.kran.blokada

import android.accessibilityservice.AccessibilityService
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.PixelFormat
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityWindowInfo

/** Pilnuje, co jest na ekranie, i zasłania zablokowane aplikacje ekranem [LockActivity]. */
class LockService : AccessibilityService() {
    private val handler = Handler(Looper.getMainLooper())
    private val recheck = Runnable { check() }
    private val coverTimeout = Runnable { hideCover() }
    private val session = Session()
    private val windowPackages = HashMap<Int, String>()
    private var cover: View? = null
    private var requestedPkg: String? = null
    private var requestedAt = 0L

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = check()
    }

    override fun onServiceConnected() {
        instance = this
        registerReceiver(screenReceiver, IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_USER_PRESENT)
        })
        check()
    }

    override fun onDestroy() {
        if (instance === this) {
            instance = null
            unregisterReceiver(screenReceiver)
        }
        handler.removeCallbacksAndMessages(null)
        hideCover()
        super.onDestroy()
    }

    override fun onInterrupt() = Unit

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED && event.windowId >= 0) {
            event.packageName?.let { windowPackages[event.windowId] = it.toString() }
        }
        check()
    }

    fun unlocked(pkg: String) {
        session.unlock(pkg, SystemClock.elapsedRealtime())
        requestedPkg = null
    }

    fun lockScreenShown() {
        requestedPkg = null
        hideCover()
    }

    private fun check() {
        handler.removeCallbacks(recheck)
        val now = SystemClock.elapsedRealtime()
        val pkg = session.update(visiblePackages(), Prefs.locked(this), now)
        // Zasłony tu nie zdejmujemy: sama zakrywa aplikację, więc system przestaje ją zgłaszać.
        if (pkg == null) return
        if (LockActivity.shownFor == pkg) return
        if (requestedPkg != pkg || now - requestedAt > RETRY_MS) {
            requestedPkg = pkg
            requestedAt = now
            showCover()
            startActivity(LockActivity.intent(this, pkg))
        }
        handler.postDelayed(recheck, RETRY_MS + 50)
    }

    private fun visiblePackages(): Set<String> {
        // Zgaszony ekran i ekran blokady telefonu liczą się jako wyjście z aplikacji.
        if (!getSystemService(PowerManager::class.java).isInteractive ||
            getSystemService(KeyguardManager::class.java).isKeyguardLocked
        ) return emptySet()

        val all = windows
        windowPackages.keys.retainAll(all.mapTo(HashSet()) { it.id })
        val result = LinkedHashSet<String>()
        for (w in all) {
            if (w.type != AccessibilityWindowInfo.TYPE_APPLICATION || w.isInPictureInPictureMode) continue
            val pkg = windowPackages[w.id] ?: w.root?.packageName?.toString()
            if (pkg == null) {
                handler.postDelayed(recheck, 100) // okno dopiero się tworzy
            } else {
                windowPackages[w.id] = pkg
                result += pkg
            }
        }
        return result
    }

    /** Nieprzezroczysta zasłona na ułamek sekundy, zanim pojawi się ekran z PIN-em. */
    private fun showCover() {
        if (cover != null) return
        val v = View(this).apply { setBackgroundColor(getColor(R.color.bg)) }
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.OPAQUE,
        )
        getSystemService(WindowManager::class.java).addView(v, lp)
        cover = v
        handler.postDelayed(coverTimeout, COVER_MS)
    }

    private fun hideCover() {
        handler.removeCallbacks(coverTimeout)
        cover?.let { getSystemService(WindowManager::class.java).removeViewImmediate(it) }
        cover = null
    }

    companion object {
        private const val RETRY_MS = 1_000L
        private const val COVER_MS = 1_500L
        var instance: LockService? = null
            private set
    }
}
