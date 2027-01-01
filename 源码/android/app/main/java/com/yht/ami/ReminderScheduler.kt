package com.yht.ami

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.drawable.Icon
import android.os.Build
import android.os.SystemClock
import org.json.JSONArray
import org.json.JSONObject
import java.util.TimeZone

/** 日程 / 待办 / 重要日子类提醒的本地闹钟调度（无需常驻后台）。 */
object ReminderScheduler {
    const val CHANNEL_ID = "ami_reminders"
    private const val PREFS = "ami_alarms"
    private const val KEY_ITEMS = "items"
    private const val KEY_SNOOZE = "native_snooze"
    private const val KEY_SNOOZE_MINUTES = "snooze_minutes"
    private const val KEY_CLOCK_EPOCH = "clock_epoch"
    private const val KEY_CLOCK_ELAPSED = "clock_elapsed"
    private const val KEY_CLOCK_OFFSET = "clock_offset"
    private const val ACTION_REMIND = "com.yht.ami.action.REMIND"
    const val ACTION_SNOOZE = "com.yht.ami.action.SNOOZE"
    const val ACTION_TODO_DONE = "com.yht.ami.action.TODO_DONE"
    const val TENCENT_MEETING_PACKAGE = "com.tencent.wemeet.app"
    private const val SNOOZE_MINUTES = 30

    fun getSnoozeMinutes(ctx: Context): Int {
        val v = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY_SNOOZE_MINUTES, SNOOZE_MINUTES)
        return v.coerceIn(1, 480)
    }

    fun setSnoozeMinutes(ctx: Context, minutes: Int): Int {
        val v = minutes.coerceIn(1, 480)
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(KEY_SNOOZE_MINUTES, v).apply()
        return v
    }

    private fun snoozeLabel(minutes: Int): String {
        return when {
            minutes == 60 -> "稍后 1 小时"
            minutes % 60 == 0 -> "稍后 ${minutes / 60} 小时"
            minutes > 60 -> "稍后 ${minutes / 60} 小时 ${minutes % 60} 分钟"
            else -> "稍后 $minutes 分钟"
        }
    }

    private fun saveClockAnchor(sp: android.content.SharedPreferences) {
        val now = System.currentTimeMillis()
        val offset = TimeZone.getDefault().getOffset(now).toLong()
        sp.edit()
            .putLong(KEY_CLOCK_EPOCH, now)
            .putLong(KEY_CLOCK_ELAPSED, SystemClock.elapsedRealtime())
            .putLong(KEY_CLOCK_OFFSET, offset)
            .apply()
    }

    /**
     * 时区切换或手动改时间后，把已排的未来提醒按本地钟面时间校正：
     * - 时区切换：补偿新旧时区偏移差（保持用户设定的当地时刻）；
     * - 手动改时间：按墙上时钟相对单调时钟的漂移量平移；
     * 同时重排主闹钟与原生稍后提醒。
     */
    fun handleClockChange(ctx: Context, action: String) {
        try {
            val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            val elapsed = SystemClock.elapsedRealtime()
            val offset = TimeZone.getDefault().getOffset(now).toLong()
            val lastEpoch = sp.getLong(KEY_CLOCK_EPOCH, now)
            val lastElapsed = sp.getLong(KEY_CLOCK_ELAPSED, elapsed)
            val lastOffset = sp.getLong(KEY_CLOCK_OFFSET, offset)
            val wallDrift = now - (lastEpoch + (elapsed - lastElapsed))
            val tzShift = if (action == Intent.ACTION_TIMEZONE_CHANGED) lastOffset - offset else 0L
            val shift = wallDrift + tzShift
            if (shift == 0L) {
                rescheduleAll(ctx)
                return
            }
            val items = try { JSONArray(sp.getString(KEY_ITEMS, "[]")) } catch (_: Exception) { JSONArray() }
            val keptItems = JSONArray()
            for (i in 0 until items.length()) {
                val item = items.optJSONObject(i) ?: continue
                cancelOne(ctx, item)
                val oldAt = item.optLong("at", 0L)
                val newAt = oldAt + shift
                if (newAt <= now) continue
                item.put("at", newAt)
                keptItems.put(item)
                scheduleOne(ctx, item)
            }
            val snoozes = try { JSONArray(sp.getString(KEY_SNOOZE, "[]")) } catch (_: Exception) { JSONArray() }
            val keptSnoozes = JSONArray()
            for (i in 0 until snoozes.length()) {
                val item = snoozes.optJSONObject(i) ?: continue
                cancelOne(ctx, item)
                val oldAt = item.optLong("at", 0L)
                val newAt = oldAt + shift
                if (newAt <= now) continue
                val oldId = item.optString("id", "")
                item.put("at", newAt)
                if (oldId.startsWith("snooze|") && oldId.endsWith("|$oldAt")) {
                    item.put("id", oldId.removeSuffix("|$oldAt") + "|$newAt")
                }
                keptSnoozes.put(item)
                scheduleOne(ctx, item)
            }
            sp.edit().putString(KEY_ITEMS, keptItems.toString()).putString(KEY_SNOOZE, keptSnoozes.toString()).apply()
            saveClockAnchor(sp)
        } catch (_: Exception) {
            rescheduleAll(ctx)
        }
    }

    fun ensureChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT >= 26) {
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                val ch = NotificationChannel(CHANNEL_ID, "日程与待办提醒", NotificationManager.IMPORTANCE_HIGH)
                ch.description = "日程开始前提醒、待办到期提醒与重要日子提醒"
                ch.enableLights(true)
                ch.lockscreenVisibility = Notification.VISIBILITY_PRIVATE
                nm.createNotificationChannel(ch)
            }
        }
    }

    /** 从闹钟 id 中解析真实待办 id：todo|t1|due → t1；snooze|todo|t1|due|at → t1。 */
    private fun todoIdOf(id: String): String? {
        val parts = id.split("|")
        return when {
            parts.size >= 2 && parts[0] == "todo" -> parts[1].takeIf { it.isNotBlank() }
            parts.size >= 3 && parts[0] == "snooze" && parts[1] == "todo" -> parts[2].takeIf { it.isNotBlank() }
            else -> null
        }
    }

    private fun baseIdOf(id: String): String {
        if (!id.startsWith("snooze|")) return id
        val rest = id.removePrefix("snooze|")
        val idx = rest.lastIndexOf('|')
        return if (idx > 0) rest.substring(0, idx) else rest
    }

    private fun openPendingIntent(ctx: Context, id: String, page: String): PendingIntent {
        val open = Intent(ctx, MainActivity::class.java).apply {
            action = ACTION_REMIND
            putExtra("ami_page", page)
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            ctx,
            id.hashCode(),
            open,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun donePendingIntent(ctx: Context, notifId: String, todoId: String): PendingIntent {
        val i = Intent(ctx, MainActivity::class.java).apply {
            action = ACTION_TODO_DONE
            putExtra("ami_action", "todo_done")
            putExtra("ami_action_id", todoId)
            putExtra("ami_notif_id", notifId)
            putExtra("ami_page", "todo")
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            ctx,
            ("done|$notifId").hashCode(),
            i,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun snoozePendingIntent(ctx: Context, id: String, title: String, body: String, page: String, tencentMeeting: Boolean): PendingIntent {
        val i = Intent(ctx, ReminderActionReceiver::class.java).apply {
            action = ACTION_SNOOZE
            putExtra("id", id)
            putExtra("title", title)
            putExtra("body", body)
            putExtra("page", page)
            putExtra("tm", tencentMeeting)
        }
        return PendingIntent.getBroadcast(
            ctx,
            ("snooze|$id").hashCode(),
            i,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun tencentMeetingPendingIntent(ctx: Context, notifId: String): PendingIntent? {
        return try {
            val launch = ctx.packageManager.getLaunchIntentForPackage(TENCENT_MEETING_PACKAGE) ?: return null
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            PendingIntent.getActivity(
                ctx,
                ("tm|$notifId").hashCode(),
                launch,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        } catch (_: Exception) {
            null
        }
    }

    fun hasNotificationPermission(ctx: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= 33) {
            ctx.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED
        } else true
    }

    fun postNotification(ctx: Context, id: String, title: String, body: String, page: String, tencentMeeting: Boolean = false): Boolean {
        return try {
            ensureChannel(ctx)
            if (!hasNotificationPermission(ctx)) return false
            val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, CHANNEL_ID) else @Suppress("DEPRECATION") Notification.Builder(ctx)
            builder
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(openPendingIntent(ctx, id, page))
            // 快捷动作：待办类多一个「标记完成」；含腾讯会议的日程提醒多一个「打开腾讯会议」；所有提醒都可「稍后」
            val todoId = todoIdOf(id)
            if (todoId != null) {
                val done = Notification.Action.Builder(
                    Icon.createWithResource(ctx, android.R.drawable.ic_popup_reminder),
                    "标记完成",
                    donePendingIntent(ctx, id, todoId)
                ).build()
                builder.addAction(done)
            }
            if (tencentMeeting) {
                val tmPi = tencentMeetingPendingIntent(ctx, id)
                if (tmPi != null) {
                    val tmAction = Notification.Action.Builder(
                        Icon.createWithResource(ctx, android.R.drawable.ic_popup_reminder),
                        "打开腾讯会议",
                        tmPi
                    ).build()
                    builder.addAction(tmAction)
                }
            }
            val snoozeMinutes = getSnoozeMinutes(ctx)
            val snooze = Notification.Action.Builder(
                Icon.createWithResource(ctx, android.R.drawable.ic_popup_reminder),
                snoozeLabel(snoozeMinutes),
                snoozePendingIntent(ctx, id, title, body, page, tencentMeeting)
            ).build()
            builder.addAction(snooze)
            nm.notify(id.hashCode(), builder.build())
            true
        } catch (e: Exception) {
            false
        }
    }

    private fun alarmIntent(ctx: Context, item: JSONObject): PendingIntent {
        val id = item.optString("id")
        val i = Intent(ctx, ReminderReceiver::class.java).apply {
            action = ACTION_REMIND
            putExtra("id", id)
            putExtra("title", item.optString("title", "阿秘提醒"))
            putExtra("body", item.optString("body", ""))
            putExtra("page", item.optString("page", "today"))
            putExtra("tm", item.optBoolean("tm", false))
        }
        return PendingIntent.getBroadcast(
            ctx,
            id.hashCode(),
            i,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun scheduleOne(ctx: Context, item: JSONObject) {
        val at = item.optLong("at", 0L)
        if (at <= System.currentTimeMillis()) return
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = alarmIntent(ctx, item)
        try {
            val canExact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
            if (Build.VERSION.SDK_INT >= 23) {
                if (canExact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
                else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            } else {
                am.set(AlarmManager.RTC_WAKEUP, at, pi)
            }
        } catch (e: SecurityException) {
            try {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            } catch (_: Exception) {
            }
        } catch (_: Exception) {
        }
    }

    private fun cancelOne(ctx: Context, item: JSONObject) {
        try {
            val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            am.cancel(alarmIntent(ctx, item))
        } catch (_: Exception) {
        }
    }

    /** 用 JS 传入的未来提醒列表整体替换本地闹钟：数组项 {id, at, title, body, page}。 */
    fun sync(ctx: Context, json: String): Boolean {
        return try {
            ensureChannel(ctx)
            val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val old = try { JSONArray(sp.getString(KEY_ITEMS, "[]")) } catch (e: Exception) { JSONArray() }
            for (i in 0 until old.length()) cancelOne(ctx, old.getJSONObject(i))
            val arr = JSONArray(json)
            val keep = JSONArray()
            val now = System.currentTimeMillis()
            for (i in 0 until arr.length()) {
                val item = arr.optJSONObject(i) ?: continue
                if (item.optLong("at", 0L) <= now) continue
                keep.put(item)
                scheduleOne(ctx, item)
                if (keep.length() >= 96) break
            }
            sp.edit().putString(KEY_ITEMS, keep.toString()).apply()
            saveClockAnchor(sp)
            true
        } catch (e: Exception) {
            false
        }
    }

    /**
     * 通知栏「稍后 30 分钟」：不打开 App，直接由原生闹钟在 30 分钟后重新通知。
     * 原生稍后提醒独立存放在 native_snooze，不会与 JS 下次 sync 的列表互相覆盖。
     */
    fun scheduleNativeSnooze(ctx: Context, id: String, title: String, body: String, page: String, minutes: Int = -1, tencentMeeting: Boolean = false): Boolean {
        return try {
            val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val arr = try { JSONArray(sp.getString(KEY_SNOOZE, "[]")) } catch (e: Exception) { JSONArray() }
            val now = System.currentTimeMillis()
            val mins = if (minutes > 0) minutes else getSnoozeMinutes(ctx)
            val at = now + mins * 60_000L
            val base = baseIdOf(id)
            val snoozeId = "snooze|$base|$at"
            val keep = JSONArray()
            for (i in 0 until arr.length()) {
                val it = arr.optJSONObject(i) ?: continue
                if (it.optLong("at", 0L) > now && it.optString("id") != snoozeId) keep.put(it)
            }
            val item = JSONObject()
                .put("id", snoozeId)
                .put("at", at)
                .put("title", title)
                .put("body", body)
                .put("page", page)
            if (tencentMeeting) item.put("tm", true)
            keep.put(item)
            // 最多保留 24 条未来稍后提醒
            val trimmed = JSONArray()
            val startIdx = maxOf(0, keep.length() - 24)
            for (i in startIdx until keep.length()) trimmed.put(keep.get(i))
            sp.edit().putString(KEY_SNOOZE, trimmed.toString()).apply()
            scheduleOne(ctx, item)
            true
        } catch (e: Exception) {
            false
        }
    }

    fun removeNativeSnooze(ctx: Context, id: String) {
        try {
            val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val arr = try { JSONArray(sp.getString(KEY_SNOOZE, "[]")) } catch (e: Exception) { JSONArray() }
            val keep = JSONArray()
            for (i in 0 until arr.length()) {
                val it = arr.optJSONObject(i) ?: continue
                if (it.optString("id") != id) keep.put(it)
            }
            sp.edit().putString(KEY_SNOOZE, keep.toString()).apply()
        } catch (_: Exception) {
        }
    }

    fun rescheduleAll(ctx: Context) {
        try {
            val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            val arr = JSONArray(sp.getString(KEY_ITEMS, "[]"))
            for (i in 0 until arr.length()) {
                val item = arr.optJSONObject(i) ?: continue
                if (item.optLong("at", 0L) > now) scheduleOne(ctx, item)
            }
            val sn = JSONArray(sp.getString(KEY_SNOOZE, "[]"))
            for (i in 0 until sn.length()) {
                val item = sn.optJSONObject(i) ?: continue
                if (item.optLong("at", 0L) > now) scheduleOne(ctx, item)
            }
            saveClockAnchor(sp)
        } catch (_: Exception) {
        }
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getStringExtra("id") ?: "ami_${System.currentTimeMillis()}"
        val title = intent.getStringExtra("title") ?: "阿秘提醒"
        val body = intent.getStringExtra("body") ?: ""
        val page = intent.getStringExtra("page") ?: "today"
        val tm = intent.getBooleanExtra("tm", false)
        if (id.startsWith("snooze|")) ReminderScheduler.removeNativeSnooze(context, id)
        ReminderScheduler.postNotification(context, id, title, body, page, tm)
    }
}

/** 通知栏动作：处理「稍后」广播；「标记完成」直接拉起主界面并交由 JS 写入待办状态。 */
class ReminderActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ReminderScheduler.ACTION_SNOOZE) return
        val id = intent.getStringExtra("id") ?: return
        val title = intent.getStringExtra("title") ?: "阿秘提醒"
        val body = intent.getStringExtra("body") ?: ""
        val page = intent.getStringExtra("page") ?: "today"
        val tm = intent.getBooleanExtra("tm", false)
        ReminderScheduler.scheduleNativeSnooze(context, id, title, body, page, tencentMeeting = tm)
        try {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(id.hashCode())
        } catch (_: Exception) {
        }
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val a = intent.action ?: return
        when (a) {
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> ReminderScheduler.rescheduleAll(context)
            Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_TIME_CHANGED -> ReminderScheduler.handleClockChange(context, a)
        }
    }
}
