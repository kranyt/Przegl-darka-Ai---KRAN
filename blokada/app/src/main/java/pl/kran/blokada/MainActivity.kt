package pl.kran.blokada

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowInsets
import android.widget.BaseAdapter
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.Switch
import android.widget.TextView
import java.text.Collator
import java.util.Locale
import kotlin.concurrent.thread

/** Wybór aplikacji do zablokowania. Sam też jest chroniony PIN-em. */
class MainActivity : Activity() {
    private class App(val pkg: String, val label: String, val icon: Drawable)

    private var apps = emptyList<App>()
    private lateinit var content: View
    private lateinit var setup: View
    private lateinit var setupText: TextView
    private lateinit var setupButton: TextView
    private lateinit var status: TextView
    private lateinit var allButton: TextView
    private val adapter = AppsAdapter()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setDecorFitsSystemWindows(false)
        setContentView(buildUi())
        thread { loadApps().let { runOnUiThread { apps = it; refresh() } } }
    }

    override fun onResume() {
        super.onResume()
        val left = leftAt
        val open = unlocked && (left == null || SystemClock.elapsedRealtime() - left <= Session.GRACE_MS)
        unlocked = open
        leftAt = null
        content.visibility = if (open) View.VISIBLE else View.INVISIBLE
        if (!open) startActivity(LockActivity.intent(this, packageName))
        if (open && !askedForNotifications) {
            askedForNotifications = true
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 0)
        }
        LockService.start(this)
        refresh()
        content.postDelayed(::refresh, 700) // usługa startuje z małym opóźnieniem
    }

    override fun onStop() {
        super.onStop()
        leftAt = SystemClock.elapsedRealtime()
    }

    private fun loadApps(): List<App> {
        val query = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val collator = Collator.getInstance(Locale.forLanguageTag("pl"))
        return packageManager.queryIntentActivities(query, 0)
            .distinctBy { it.activityInfo.packageName }
            .filter { it.activityInfo.packageName != packageName }
            .map {
                val a = it.activityInfo.applicationInfo
                App(a.packageName, a.loadLabel(packageManager).toString(), a.loadIcon(packageManager))
            }
            .sortedWith { a, b -> collator.compare(a.label, b.label) }
    }

    private fun refresh() {
        val on = LockService.instance != null
        val locked = Prefs.locked(this)
        val count = apps.count { it.pkg in locked }
        val step = Permissions.next(this)
        setup.visibility = if (step == null) View.GONE else View.VISIBLE
        if (step != null) {
            setupText.text = step.text + "\n\nGdy telefon nie pozwala: Informacje o aplikacji → ⋮ → " +
                "Zezwól na ustawienia z ograniczeniami."
            setupButton.text = step.button
        }
        status.text = if (on) "Działa w tle · zablokowane aplikacje: $count" else "Blokada jest wyłączona"
        allButton.text = if (allLocked()) "Odblokuj wszystkie" else "Zablokuj wszystkie"
        adapter.notifyDataSetChanged()
    }

    private fun allLocked() = apps.isNotEmpty() && Prefs.locked(this).containsAll(apps.map { it.pkg })

    private fun buildUi(): View {
        val root = GlassLayout(this).apply { id = R.id.glass_root }
        fun text(value: String, sp: Float) = TextView(this).apply {
            text = value
            textSize = sp
            setTextColor(Color.WHITE)
        }
        fun lp(h: Int, top: Int, weight: Float = 0f) =
            LinearLayout.LayoutParams(MATCH_PARENT, h, weight).apply { topMargin = root.dp(top) }

        status = text("", 15f).apply { alpha = 0.85f }
        setup = GlassPanel(this, 28).apply {
            addView(LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(18), dp(16), dp(18), dp(18))
                setupText = text("", 14f)
                addView(setupText)
                setupButton = GlassButton(context, "", 16f) {
                    Permissions.next(this@MainActivity)?.let { startActivity(it.intent) }
                }
                addView(setupButton, lp(dp(48), 14))
                addView(GlassButton(context, "Informacje o aplikacji", 16f) {
                    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
                }, lp(dp(48), 10))
            })
        }
        allButton = GlassButton(this, "", 16f) {
            Prefs.setLocked(this, if (allLocked()) emptySet() else apps.mapTo(HashSet()) { it.pkg })
            refresh()
        }
        val list = GlassPanel(this, 28).apply {
            addView(ListView(context).apply {
                adapter = this@MainActivity.adapter
                divider = null
                isVerticalScrollBarEnabled = false
                clipToPadding = false
                setPadding(0, dp(8), 0, dp(8))
                setOnItemClickListener { _, _, i, _ ->
                    val pkg = apps[i].pkg
                    val locked = Prefs.locked(context)
                    Prefs.setLocked(context, if (pkg in locked) locked - pkg else locked + pkg)
                    refresh()
                }
            }, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        }
        content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(16), dp(16), dp(12))
            addView(text("Blokada aplikacji", 28f))
            addView(status, lp(WRAP_CONTENT, 2))
            addView(setup, lp(WRAP_CONTENT, 14))
            addView(allButton, lp(dp(50), 14))
            addView(list, lp(0, 14, 1f))
        }
        root.addView(content, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        root.setOnApplyWindowInsetsListener { v, insets ->
            val i = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            v.setPadding(i.left, i.top, i.right, i.bottom)
            insets
        }
        root.collectGlass()
        return root
    }

    private inner class AppsAdapter : BaseAdapter() {
        override fun getCount() = apps.size
        override fun getItem(i: Int) = apps[i]
        override fun getItemId(i: Int) = i.toLong()

        override fun getView(i: Int, old: View?, parent: ViewGroup): View {
            val row = old as LinearLayout? ?: LinearLayout(this@MainActivity).apply {
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(18), 0, dp(18), 0)
                minimumHeight = dp(60)
                addView(ImageView(context), LinearLayout.LayoutParams(dp(38), dp(38)))
                addView(TextView(context).apply {
                    textSize = 16f
                    setTextColor(Color.WHITE)
                    setPadding(dp(14), 0, dp(10), 0)
                }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
                addView(Switch(context).apply {
                    isClickable = false
                    isFocusable = false
                })
            }
            val app = apps[i]
            (row.getChildAt(0) as ImageView).setImageDrawable(app.icon)
            (row.getChildAt(1) as TextView).text = app.label
            (row.getChildAt(2) as Switch).isChecked = app.pkg in Prefs.locked(this@MainActivity)
            return row
        }
    }

    companion object {
        private var unlocked = false
        private var askedForNotifications = false
        private var leftAt: Long? = null

        fun unlock() {
            unlocked = true
            leftAt = SystemClock.elapsedRealtime()
        }
    }
}
