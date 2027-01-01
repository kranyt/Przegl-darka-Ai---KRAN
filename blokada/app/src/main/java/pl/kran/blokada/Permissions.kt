package pl.kran.blokada

import android.annotation.SuppressLint
import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.os.Process
import android.provider.Settings

object Permissions {
    class Step(val text: String, val button: String, val intent: Intent)

    private fun usage(c: Context) = c.getSystemService(AppOpsManager::class.java)
        .unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.packageName) == AppOpsManager.MODE_ALLOWED

    private fun battery(c: Context) =
        c.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(c.packageName)

    /** Bez tych dwóch zgód blokada nie może działać. */
    fun ready(c: Context) = usage(c) && Settings.canDrawOverlays(c)

    /** Następna brakująca zgoda albo null, gdy wszystko jest gotowe. */
    @SuppressLint("BatteryLife") // stałe działanie w tle to główna funkcja aplikacji
    fun next(c: Context): Step? {
        val uri = Uri.parse("package:${c.packageName}")
        return when {
            !usage(c) -> Step(
                "Krok 1 z 3: zezwól na dostęp do danych o użyciu, żeby było wiadomo, jaka aplikacja jest otwarta.",
                "Dostęp do użycia", Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, uri),
            )
            !Settings.canDrawOverlays(c) -> Step(
                "Krok 2 z 3: zezwól na wyświetlanie nad innymi aplikacjami, żeby ekran z PIN-em mógł je zasłonić.",
                "Wyświetlanie nad innymi", Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, uri),
            )
            !battery(c) -> Step(
                "Krok 3 z 3: zezwól na działanie w tle bez ograniczeń baterii, żeby telefon nie wyłączał blokady.",
                "Działanie w tle", Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, uri),
            )
            else -> null
        }
    }
}
