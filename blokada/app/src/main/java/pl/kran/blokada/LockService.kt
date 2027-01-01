package pl.kran.blokada

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import android.view.View
import android.view.WindowManager

/** Działa stale w tle: pilnuje, co jest na ekranie, i zasłania zablokowane aplikacje. */
class LockService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private val coverTimeout = Runnable { hideCover() }
    private val session = Session()
    private lateinit var foreground: Foreground
    private var lastEvent = 0L
    private var cover: View? = null
    private var requestedPkg: String? = null
    private var requestedAt = 0L

    private val tick = object : Runnable {
        override fun run() {
            handler.removeCallbacks(this)
            val interactive = getSystemService(PowerManager::class.java).isInteractive
            check(interactive)
            // Przy zgaszonym ekranie nie ma czego pilnować; wznawia nas screenReceiver.
            if (interactive) handler.postDelayed(this, POLL_MS)
        }
    }

    private val screenReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = tick.run()
    }

    override fun onCreate() {
        super.onCreate()
        try {
            startForeground(1, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } catch (e: IllegalStateException) {
            Log.w("Blokada", "System nie pozwolił wystartować w tle", e)
            stopSelf()
            return
        }
        val home = packageManager.resolveActivity(
            Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY,
        )?.activityInfo?.packageName
        foreground = Foreground(home)
        lastEvent = System.currentTimeMillis() - HISTORY_MS
        registerReceiver(screenReceiver, IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_USER_PRESENT)
        })
        instance = this
        tick.run()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int) = START_STICKY

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        if (instance === this) {
            instance = null
            unregisterReceiver(screenReceiver)
        }
        handler.removeCallbacksAndMessages(null)
        hideCover()
        super.onDestroy()
    }

    fun unlocked(pkg: String) {
        session.unlock(pkg, SystemClock.elapsedRealtime())
        requestedPkg = null
    }

    fun lockScreenShown() {
        requestedPkg = null
        hideCover()
    }

    private fun check(interactive: Boolean) {
        if (!Permissions.ready(this)) {
            stopSelf()
            return
        }
        readEvents()
        // Zgaszony ekran i ekran blokady telefonu liczą się jako wyjście z aplikacji.
        val away = !interactive || getSystemService(KeyguardManager::class.java).isKeyguardLocked
        val visible = if (away) emptySet() else foreground.packages
        val now = SystemClock.elapsedRealtime()
        val pkg = session.update(visible, Prefs.locked(this), now) ?: return
        if (LockActivity.shownFor == pkg) return
        if (requestedPkg != pkg || now - requestedAt > RETRY_MS) {
            requestedPkg = pkg
            requestedAt = now
            showCover()
            startActivity(LockActivity.intent(this, pkg))
        }
    }

    private fun readEvents() {
        val now = System.currentTimeMillis()
        // Zakładka na wypadek zdarzeń dopisanych z opóźnieniem i przestawienia zegara.
        val from = minOf(lastEvent, now) - OVERLAP_MS
        val events = getSystemService(UsageStatsManager::class.java).queryEvents(from, now + OVERLAP_MS) ?: return
        val e = UsageEvents.Event()
        while (events.getNextEvent(e)) {
            foreground.event(e.eventType, e.packageName ?: continue, e.className)
            lastEvent = e.timeStamp
        }
    }

    /** Nieprzezroczysta zasłona na ułamek sekundy, zanim pojawi się ekran z PIN-em. */
    private fun showCover() {
        if (cover != null) return
        val v = View(this).apply { setBackgroundColor(getColor(R.color.bg)) }
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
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

    private fun notification(): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel("lock", "Działanie w tle", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) },
        )
        val open = PendingIntent.getActivity(
            this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, "lock")
            .setSmallIcon(R.drawable.ic_lock)
            .setContentTitle("Blokada aplikacji działa")
            .setContentText("Wybrane aplikacje wymagają PIN-u lub odcisku")
            .setContentIntent(open)
            .setOngoing(true)
            .build()
    }

    companion object {
        private const val POLL_MS = 250L
        private const val OVERLAP_MS = 2_000L
        private const val HISTORY_MS = 3_600_000L
        private const val RETRY_MS = 1_000L
        private const val COVER_MS = 1_500L
        var instance: LockService? = null
            private set

        fun start(c: Context) {
            if (instance == null && Permissions.ready(c)) c.startForegroundService(Intent(c, LockService::class.java))
        }
    }
}

/** Wznawia blokadę po restarcie telefonu i po aktualizacji aplikacji. */
class StartReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = LockService.start(context)
}
