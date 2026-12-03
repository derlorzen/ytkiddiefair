package de.lorzen.kinderkino

import android.app.admin.DeviceAdminReceiver

/** Nötig, damit Kinderkino per adb als Geräteinhaber (echter Kiosk-Modus) eingerichtet werden kann. */
class AdminReceiver : DeviceAdminReceiver()
