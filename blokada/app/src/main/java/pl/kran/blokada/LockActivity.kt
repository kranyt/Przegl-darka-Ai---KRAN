package pl.kran.blokada

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Bundle
import android.os.CancellationSignal
import android.os.PowerManager
import android.os.SystemClock
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
import android.view.WindowManager
import android.view.animation.CycleInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.window.OnBackInvokedDispatcher

/** Ekran blokady: na górze klawiatura PIN, na dole odcisk palca. */
class LockActivity : Activity() {
    private lateinit var pkg: String
    private lateinit var icon: ImageView
    private lateinit var title: TextView
    private lateinit var message: TextView
    private lateinit var dots: PinDots
    private var entered = ""
    private var biometric: CancellationSignal? = null
    private var askedForFinger = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        window.setDecorFitsSystemWindows(false)
        setContentView(buildUi())
        onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { goHome() }
        bind(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getStringExtra(EXTRA_PKG) != pkg) {
            biometric?.cancel()
            askedForFinger = false
            bind(intent)
        }
    }

    override fun onResume() {
        super.onResume()
        shownFor = pkg
        LockService.instance?.lockScreenShown()
        if (!askedForFinger) {
            askedForFinger = true
            window.decorView.post { if (!isFinishing) askForFinger() }
        }
    }

    override fun onStop() {
        super.onStop()
        shownFor = null
        askedForFinger = false
        biometric?.cancel()
        setEntered("")
        // Przy zgaszonym ekranie zostajemy, żeby po wybudzeniu nie mignęła zablokowana aplikacja.
        if (getSystemService(PowerManager::class.java).isInteractive) finishAndRemoveTask()
    }

    private fun bind(intent: Intent) {
        pkg = intent.getStringExtra(EXTRA_PKG) ?: packageName
        setEntered("")
        message.text = "Wpisz PIN albo użyj odcisku"
        try {
            val info = packageManager.getApplicationInfo(pkg, 0)
            icon.setImageDrawable(info.loadIcon(packageManager))
            title.text = info.loadLabel(packageManager)
        } catch (_: PackageManager.NameNotFoundException) {
            title.text = pkg
        }
    }

    private fun buildUi(): View {
        val root = GlassLayout(this).apply { id = R.id.glass_root }
        fun text(sp: Float) = TextView(this).apply {
            textSize = sp
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
        }
        icon = ImageView(this)
        title = text(22f)
        message = text(14f).apply {
            alpha = 0.85f
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        dots = PinDots(this)

        val top = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(0, dp(12), 0, 0)
            addView(icon, LinearLayout.LayoutParams(dp(48), dp(48)))
            addView(title, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(6) })
            addView(message, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
            addView(dots, LinearLayout.LayoutParams(MATCH_PARENT, dp(38)))
        }
        for (line in listOf("123", "456", "789", " 0<")) {
            val row = LinearLayout(this).apply { isBaselineAligned = false }
            for (c in line) {
                val key: View = when (c) {
                    ' ' -> View(this)
                    '<' -> GlassButton(this, "⌫", 24f) { setEntered(entered.dropLast(1)) }
                        .apply { contentDescription = "Usuń cyfrę" }
                    else -> GlassButton(this, c.toString(), 28f) { digit(c) }
                }
                row.addView(key, LinearLayout.LayoutParams(root.dp(68), root.dp(68)).apply { setMargins(root.dp(12), root.dp(6), root.dp(12), root.dp(6)) })
            }
            top.addView(row, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT))
        }

        val finger = GlassPanel(this, 48).apply {
            isClickable = true
            isFocusable = true
            contentDescription = "Użyj odcisku palca"
            setOnClickListener { askForFinger() }
            addView(ImageView(this@LockActivity).apply { setImageResource(R.drawable.ic_finger) },
                FrameLayout.LayoutParams(dp(56), dp(56), Gravity.CENTER))
        }
        val bottom = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(0, 0, 0, dp(64))
            addView(finger, LinearLayout.LayoutParams(dp(96), dp(96)))
            addView(text(14f).apply { text = "Odcisk palca" },
                LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = dp(10) })
        }

        root.addView(top, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, Gravity.TOP))
        root.addView(bottom, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, Gravity.BOTTOM))
        root.setOnApplyWindowInsetsListener { v, insets ->
            val i = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            v.setPadding(i.left, i.top, i.right, i.bottom)
            insets
        }
        root.collectGlass()
        return root
    }

    private fun setEntered(value: String) {
        entered = value
        dots.filled = value.length
    }

    private fun digit(c: Char) {
        if (entered.length >= 4) return
        dots.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        setEntered(entered + c)
        if (entered.length < 4) return

        val now = SystemClock.elapsedRealtime()
        if (guard.check(entered, now)) {
            success()
            return
        }
        setEntered("")
        val wait = guard.waitMs(now)
        message.text = if (wait > 0) "Za dużo prób. Poczekaj ${(wait + 999) / 1000} s" else "Zły PIN"
        dots.performHapticFeedback(HapticFeedbackConstants.REJECT)
        dots.animate().translationX(dots.dp(10).toFloat()).setInterpolator(CycleInterpolator(3f)).setDuration(300)
            .withEndAction { dots.translationX = 0f }
    }

    private fun askForFinger() {
        biometric?.cancel()
        val strong = BiometricManager.Authenticators.BIOMETRIC_STRONG
        when (getSystemService(BiometricManager::class.java).canAuthenticate(strong)) {
            BiometricManager.BIOMETRIC_SUCCESS -> Unit
            BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> {
                message.text = "Brak odcisku w ustawieniach telefonu. Wpisz PIN"
                return
            }
            else -> {
                message.text = "Odcisk niedostępny. Wpisz PIN"
                return
            }
        }
        val signal = CancellationSignal().also { biometric = it }
        val target = pkg
        BiometricPrompt.Builder(this)
            .setTitle("Odblokuj: ${title.text}")
            .setAllowedAuthenticators(strong)
            .setConfirmationRequired(false)
            .setNegativeButton("Wpisz PIN", mainExecutor) { _, _ -> }
            .build()
            .authenticate(signal, mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    if (!signal.isCanceled && target == pkg) success()
                }

                override fun onAuthenticationError(code: Int, text: CharSequence) {
                    if (code == BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT ||
                        code == BiometricPrompt.BIOMETRIC_ERROR_LOCKOUT_PERMANENT
                    ) message.text = "Odcisk chwilowo zablokowany. Wpisz PIN"
                }
            })
    }

    private fun success() {
        if (pkg == packageName) MainActivity.unlock() else LockService.instance?.unlocked(pkg)
        finishAndRemoveTask()
    }

    /** Najpierw ekran główny, dopiero potem (w onStop) znikamy, więc aplikacja pod spodem nie mignie. */
    private fun goHome() {
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    companion object {
        private const val EXTRA_PKG = "pkg"
        private val guard = PinGuard(BuildConfig.PIN)

        /** Aplikacja, dla której ekran blokady jest teraz widoczny. */
        var shownFor: String? = null
            private set

        fun intent(c: Context, pkg: String): Intent = Intent(c, LockActivity::class.java)
            .putExtra(EXTRA_PKG, pkg)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
    }
}
