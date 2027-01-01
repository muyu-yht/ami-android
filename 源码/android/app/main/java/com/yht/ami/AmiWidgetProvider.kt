package com.yht.ami

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** 桌面小组件数据读取：直接读应用私有 JSON 文件，离线可用，不启动 WebView。 */
object WidgetData {
    data class Snapshot(
        val todoCount: Int,
        val todoFirst: String,
        val todoFirstId: String,
        val todoMore: Boolean,
        val schedCount: Int,
        val schedFirst: String
    )

    private fun readArray(context: Context, name: String): JSONArray {
        return try {
            val f = File(context.filesDir, "ami-data/$name")
            if (!f.isFile) return JSONArray()
            JSONArray(f.readText(Charsets.UTF_8))
        } catch (_: Exception) {
            JSONArray()
        }
    }

    fun snapshot(context: Context): Snapshot {
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.CHINA).format(Date())
        val todos = mutableListOf<Triple<String, String, String>>()
        val arr = readArray(context, "todos.json")
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            if (o.optBoolean("done", false)) continue
            val title = o.optString("title", "").trim()
            if (title.isEmpty()) continue
            val due = if (o.isNull("due")) "" else o.optString("due", "").trim()
            // 今日小组件：无截止日期的快速待办 + 今天到期 / 已逾期的未完成待办
            if (due.isEmpty() || (due.length >= 10 && due.substring(0, 10) <= today)) {
                todos.add(Triple(if (due.isEmpty()) "9999" else due, title, o.optString("id", "")))
            }
        }
        todos.sortBy { it.first }
        val scheds = mutableListOf<Pair<String, String>>()
        val sarr = readArray(context, "schedules.json")
        for (i in 0 until sarr.length()) {
            val o = sarr.optJSONObject(i) ?: continue
            val start = o.optString("start", "")
            if (start.length < 10 || start.substring(0, 10) != today) continue
            val title = o.optString("title", "").trim()
            if (title.isEmpty()) continue
            val allDay = o.optBoolean("allDay", false)
            val time = if (!allDay && start.length >= 16) start.substring(11, 16) else "全天"
            scheds.add(start to "$time $title")
        }
        scheds.sortBy { it.first }
        return Snapshot(
            todoCount = todos.size,
            todoFirst = todos.firstOrNull()?.second ?: "",
            todoFirstId = todos.firstOrNull()?.third ?: "",
            todoMore = todos.size > 1,
            schedCount = scheds.size,
            schedFirst = scheds.firstOrNull()?.second ?: ""
        )
    }
}

private fun widgetPendingIntent(context: Context, requestCode: Int, page: String, quick: String? = null): PendingIntent {
    val i = Intent(context, MainActivity::class.java).apply {
        action = "com.yht.ami.action.WIDGET"
        putExtra("ami_page", page)
        if (!quick.isNullOrBlank()) putExtra("ami_quick", quick)
        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    return PendingIntent.getActivity(
        context,
        requestCode,
        i,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
}

class AmiTodayWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (id in appWidgetIds) updateTodayWidget(context, appWidgetManager, id)
    }

    override fun onEnabled(context: Context) {
        try {
            AmiWidgetUpdater.refreshAll(context)
        } catch (_: Exception) {
        }
    }

    companion object {
        fun updateTodayWidget(context: Context, mgr: AppWidgetManager, widgetId: Int) {
            val s = WidgetData.snapshot(context)
            val views = RemoteViews(context.packageName, R.layout.ami_widget_today)
            views.setTextViewText(R.id.widget_count, if (s.todoCount > 0) "待办 ${s.todoCount}" else "今日")
            views.setTextViewText(
                R.id.widget_line1,
                if (s.todoCount == 0) "今天没有待办" else "待办 ${s.todoCount} 项：${s.todoFirst}${if (s.todoMore) " 等" else ""}"
            )
            views.setTextViewText(
                R.id.widget_line2,
                if (s.schedCount == 0) "今日日程 0 项 · 点击打开阿秘" else "今日日程 ${s.schedCount} 项：${s.schedFirst}"
            )
            views.setOnClickPendingIntent(R.id.widget_root, widgetPendingIntent(context, widgetId * 10 + 1, "today"))
            views.setOnClickPendingIntent(R.id.widget_btn_todo, widgetPendingIntent(context, widgetId * 10 + 2, "todo"))
            views.setOnClickPendingIntent(R.id.widget_btn_chat, widgetPendingIntent(context, widgetId * 10 + 3, "chat"))
            val doneId = s.todoFirstId
            if (doneId.isNotEmpty()) {
                views.setViewVisibility(R.id.widget_btn_done, android.view.View.VISIBLE)
                views.setTextViewText(R.id.widget_btn_done, if (doneId.isNotEmpty()) "完成首条" else "全部完成")
                val doneIntent = Intent(context, MainActivity::class.java).apply {
                    action = ReminderScheduler.ACTION_TODO_DONE
                    putExtra("ami_action_id", doneId)
                    flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                }
                val pi = PendingIntent.getActivity(
                    context, widgetId * 10 + 4, doneIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.widget_btn_done, pi)
            } else {
                views.setViewVisibility(R.id.widget_btn_done, android.view.View.GONE)
            }
            mgr.updateAppWidget(widgetId, views)
        }
    }
}

class AmiQuickWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (id in appWidgetIds) updateQuickWidget(context, appWidgetManager, id)
    }

    companion object {
        fun updateQuickWidget(context: Context, mgr: AppWidgetManager, widgetId: Int) {
            val views = RemoteViews(context.packageName, R.layout.ami_widget_quick)
            views.setOnClickPendingIntent(R.id.widget_quick_main, widgetPendingIntent(context, widgetId * 10 + 1, "todo", "new_todo"))
            views.setOnClickPendingIntent(R.id.widget_quick_chat, widgetPendingIntent(context, widgetId * 10 + 2, "chat"))
            mgr.updateAppWidget(widgetId, views)
        }
    }
}

object AmiWidgetUpdater {
    fun refreshAll(context: Context) {
        try {
            val mgr = AppWidgetManager.getInstance(context) ?: return
            val todayIds = mgr.getAppWidgetIds(ComponentName(context, AmiTodayWidgetProvider::class.java))
            for (id in todayIds) AmiTodayWidgetProvider.updateTodayWidget(context, mgr, id)
            val quickIds = mgr.getAppWidgetIds(ComponentName(context, AmiQuickWidgetProvider::class.java))
            for (id in quickIds) AmiQuickWidgetProvider.updateQuickWidget(context, mgr, id)
        } catch (_: Exception) {
        }
    }
}
