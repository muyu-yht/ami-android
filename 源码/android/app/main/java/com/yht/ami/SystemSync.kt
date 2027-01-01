package com.yht.ami

import android.content.ContentValues
import android.content.Context
import android.provider.CalendarContract
import android.provider.ContactsContract
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

/** 系统日历 / 系统通讯录写入（需运行时权限 WRITE_CALENDAR / WRITE_CONTACTS）。 */
object SystemSync {
    private fun parseDT(s: String): Long? {
        val raw = s.trim().replace(' ', 'T')
        val patterns = listOf("yyyy-MM-dd'T'HH:mm", "yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd")
        for (p in patterns) {
            try {
                val fmt = SimpleDateFormat(p, Locale.CHINA)
                fmt.isLenient = false
                val d = fmt.parse(raw) ?: continue
                return d.time
            } catch (_: Exception) {
            }
        }
        return null
    }

    fun addCalendarEvent(ctx: Context, payload: JSONObject): JSONObject {
        val title = payload.optString("title", "").trim().ifEmpty { "阿秘日程" }
        val startStr = payload.optString("start", "").trim()
        val endStr = payload.optString("end", "").trim()
        val start = parseDT(startStr) ?: return JSONObject().put("ok", false).put("error", "日程开始时间格式不正确")
        var end = if (endStr.isNotEmpty()) parseDT(endStr) else null
        if (end == null || end <= start) end = start + 3600_000L
        val allDay = startStr.length <= 10 || payload.optBoolean("allDay", false)
        var calendarId = -1L
        try {
            val proj = arrayOf(
                CalendarContract.Calendars._ID,
                CalendarContract.Calendars.VISIBLE,
                CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL
            )
            ctx.contentResolver.query(
                CalendarContract.Calendars.CONTENT_URI, proj, null, null,
                CalendarContract.Calendars._ID + " ASC"
            )?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getLong(0)
                    val visible = c.getInt(1) == 1
                    val access = c.getInt(2)
                    if (visible && access >= CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) {
                        calendarId = id
                        break
                    }
                }
            }
        } catch (_: Exception) {
        }
        if (calendarId < 0) {
            return JSONObject().put("ok", false).put("error", "系统里没有可写入的日历账户，请先在手机日历中添加或登录一个账户")
        }
        return try {
            val values = ContentValues().apply {
                put(CalendarContract.Events.CALENDAR_ID, calendarId)
                put(CalendarContract.Events.TITLE, title)
                put(CalendarContract.Events.DESCRIPTION, payload.optString("note", "").take(4000))
                put(CalendarContract.Events.EVENT_LOCATION, payload.optString("location", "").take(300))
                put(CalendarContract.Events.DTSTART, start)
                put(CalendarContract.Events.DTEND, end)
                put(CalendarContract.Events.EVENT_TIMEZONE, TimeZone.getDefault().id)
                if (allDay) put(CalendarContract.Events.ALL_DAY, 1)
            }
            val uri = ctx.contentResolver.insert(CalendarContract.Events.CONTENT_URI, values)
                ?: return JSONObject().put("ok", false).put("error", "写入系统日历失败")
            JSONObject().put("ok", true).put("eventUri", uri.toString())
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("error", "写入系统日历失败：${e.message ?: "未知错误"}")
        }
    }

    fun addContact(ctx: Context, payload: JSONObject): JSONObject {
        val name = payload.optString("name", "").trim()
        if (name.isEmpty()) return JSONObject().put("ok", false).put("error", "联系人姓名不能为空")
        return try {
            val raw = ContentValues().apply {
                put(ContactsContract.RawContacts.ACCOUNT_TYPE, null as String?)
                put(ContactsContract.RawContacts.ACCOUNT_NAME, null as String?)
            }
            val rawUri = ctx.contentResolver.insert(ContactsContract.RawContacts.CONTENT_URI, raw)
                ?: return JSONObject().put("ok", false).put("error", "创建系统联系人失败")
            val rawId = rawUri.lastPathSegment?.toLongOrNull()
                ?: return JSONObject().put("ok", false).put("error", "创建系统联系人失败")
            fun addData(mime: String, key: String, value: String) {
                if (value.isBlank()) return
                val v = ContentValues().apply {
                    put(ContactsContract.Data.RAW_CONTACT_ID, rawId)
                    put(ContactsContract.Data.MIMETYPE, mime)
                    put(key, value)
                }
                ctx.contentResolver.insert(ContactsContract.Data.CONTENT_URI, v)
            }
            addData(ContactsContract.CommonDataKinds.StructuredName.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.StructuredName.DISPLAY_NAME, name)
            addData(ContactsContract.CommonDataKinds.Phone.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Phone.NUMBER, payload.optString("phone", "").trim())
            addData(ContactsContract.CommonDataKinds.Email.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Email.ADDRESS, payload.optString("email", "").trim())
            val org = listOf(payload.optString("company", "").trim(), payload.optString("title", "").trim()).filter { it.isNotEmpty() }.joinToString(" ")
            addData(ContactsContract.CommonDataKinds.Organization.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Organization.COMPANY, org)
            addData(ContactsContract.CommonDataKinds.Note.CONTENT_ITEM_TYPE, ContactsContract.CommonDataKinds.Note.NOTE, payload.optString("note", "").trim())
            JSONObject().put("ok", true).put("contactUri", rawUri.toString())
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("error", "写入系统通讯录失败：${e.message ?: "未知错误"}")
        }
    }
}
