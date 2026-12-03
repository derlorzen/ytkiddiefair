package de.lorzen.kinderkino

import android.app.Activity
import android.app.ActivityManager
import android.app.UiModeManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.os.Build

/**
 * Kiosk-Modus: hält das Kind in der App.
 *
 * Stufe 1 (jedes Android-Gerät): Bildschirm-Fixierung. Android fragt einmal nach, Lösen nur mit
 *   Tastenkombination (+ Geräte-PIN, falls in den Android-Einstellungen aktiviert).
 *   Zusätzlich kann Kinderkino als Startbildschirm-App gewählt werden – die Home-Taste führt dann zurück.
 * Stufe 2 (Geräteinhaber, einmalig per adb eingerichtet): echter Kiosk. Keine Home-/Übersicht-Taste,
 *   keine Benachrichtigungen; verlassen nur über den Elternbereich mit PIN.
 *
 * Auf Fire TV / Android TV gibt es keine Fixierung; dort zählt die App nur die Zeit.
 */
class Kiosk(private val activity: Activity) {

    private val prefs = activity.getSharedPreferences("kinderkino", Context.MODE_PRIVATE)
    private val dpm = activity.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    private val am = activity.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
    private val admin = ComponentName(activity, AdminReceiver::class.java)
    private var pinRequested = false

    val isDeviceOwner: Boolean get() = dpm.isDeviceOwnerApp(activity.packageName)

    val isTv: Boolean
        get() {
            val ui = activity.getSystemService(Context.UI_MODE_SERVICE) as UiModeManager
            return ui.currentModeType == Configuration.UI_MODE_TYPE_TELEVISION ||
                activity.packageManager.hasSystemFeature(PackageManager.FEATURE_LEANBACK) ||
                activity.packageManager.hasSystemFeature("amazon.hardware.fire_tv")
        }

    /** Wollen die Eltern den Kiosk-Modus? (Standard: an) */
    var enabled: Boolean
        get() = prefs.getBoolean("kiosk", true)
        set(v) { prefs.edit().putBoolean("kiosk", v).apply(); pinRequested = false; apply() }

    @Suppress("DEPRECATION")
    val lockTaskActive: Boolean
        get() = if (Build.VERSION.SDK_INT >= 23) am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
        else am.isInLockTaskMode

    val isDefaultHome: Boolean
        get() {
            val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
            val info = activity.packageManager.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY)
            return info?.activityInfo?.packageName == activity.packageName
        }

    /** Wird bei jedem Öffnen der App aufgerufen. */
    fun apply() {
        try {
            if (isDeviceOwner) applyDeviceOwner() else applyPinning()
        } catch (e: Exception) {
            // Manche Geräte (z. B. ältere Fire OS) unterstützen das nicht – App läuft trotzdem.
        }
    }

    private fun applyDeviceOwner() {
        dpm.setLockTaskPackages(admin, arrayOf(activity.packageName))
        if (enabled) {
            val filter = IntentFilter(Intent.ACTION_MAIN).apply {
                addCategory(Intent.CATEGORY_HOME)
                addCategory(Intent.CATEGORY_DEFAULT)
            }
            dpm.addPersistentPreferredActivity(admin, filter, ComponentName(activity, MainActivity::class.java))
            if (Build.VERSION.SDK_INT >= 28) dpm.setLockTaskFeatures(admin, DevicePolicyManager.LOCK_TASK_FEATURE_NONE)
            if (!lockTaskActive) activity.startLockTask()
        } else {
            dpm.clearPackagePersistentPreferredActivities(admin, activity.packageName)
            if (lockTaskActive) activity.stopLockTask()
        }
    }

    private fun applyPinning() {
        if (isTv) return
        if (enabled) {
            // Nur einmal pro App-Start fragen, sonst nervt die Rückfrage
            if (!lockTaskActive && !pinRequested) { pinRequested = true; activity.startLockTask() }
        } else if (lockTaskActive) {
            activity.stopLockTask()
        }
    }

    /** Geräteinhaber-Rechte abgeben (nötig, bevor die App deinstalliert werden kann). */
    fun removeDeviceOwner() {
        if (!isDeviceOwner) return
        enabled = false
        dpm.clearPackagePersistentPreferredActivities(admin, activity.packageName)
        @Suppress("DEPRECATION")
        dpm.clearDeviceOwnerApp(activity.packageName)
    }
}
