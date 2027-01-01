package com.yht.ami

import android.util.Base64
import android.util.Log
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ConcurrentHashMap

/**
 * Native HTTP bridge for WebView backend.
 * Uses HttpURLConnection (system TLS, no CORS) and streams chunks back into JS through
 * window.__amiHttpEvent(requestId, eventJson).
 */
class HttpBridge(private val activity: MainActivity) {
    private val connections = ConcurrentHashMap<String, HttpURLConnection>()
    private val cancelled = ConcurrentHashMap<String, Boolean>()

    private fun emit(requestId: String, event: JSONObject) {
        val idQ = JSONObject.quote(requestId)
        val eventQ = JSONObject.quote(event.toString())
        activity.runOnUiThread {
            activity.webView.evaluateJavascript(
                "window.__amiHttpEvent && window.__amiHttpEvent($idQ, $eventQ);",
                null
            )
        }
    }

    fun start(requestId: String, requestJson: String) {
        cancelled.remove(requestId)
        Thread {
            var conn: HttpURLConnection? = null
            try {
                val req = JSONObject(requestJson)
                val url = URL(req.getString("url"))
                val method = req.optString("method", "GET").uppercase()
                val timeoutMs = req.optInt("timeoutMs", 180000).coerceIn(1000, 600000)
                conn = (url.openConnection() as HttpURLConnection)
                connections[requestId] = conn
                conn.requestMethod = method
                conn.connectTimeout = minOf(timeoutMs, 30000)
                conn.readTimeout = timeoutMs
                conn.instanceFollowRedirects = true
                conn.useCaches = false
                val headers = req.optJSONObject("headers")
                if (headers != null) {
                    val keys = headers.keys()
                    while (keys.hasNext()) {
                        val k = keys.next()
                        val v = headers.optString(k, "")
                        if (k.equals("Content-Length", true) || k.equals("Host", true) || k.equals("Connection", true)) continue
                        conn.setRequestProperty(k, v)
                    }
                }
                val bodyB64 = req.optString("bodyBase64", "")
                if (bodyB64.isNotEmpty() && method != "GET" && method != "HEAD") {
                    val bytes = Base64.decode(bodyB64, Base64.DEFAULT)
                    conn.doOutput = true
                    conn.setFixedLengthStreamingMode(bytes.size)
                    conn.outputStream.use { it.write(bytes) }
                }
                val status = conn.responseCode
                val respHeaders = JSONObject()
                conn.headerFields?.forEach { (k, v) ->
                    if (k != null && v != null && v.isNotEmpty()) respHeaders.put(k, v.joinToString(", "))
                }
                emit(requestId, JSONObject().put("type", "head").put("status", status).put("headers", respHeaders))
                if (cancelled[requestId] == true) {
                    emit(requestId, JSONObject().put("type", "error").put("message", "已取消"))
                    return@Thread
                }
                val stream = if (status in 200..399) conn.inputStream else (conn.errorStream ?: conn.inputStream)
                if (stream != null) {
                    val reader = BufferedReader(InputStreamReader(stream, Charsets.UTF_8), 8192)
                    val buf = CharArray(4096)
                    while (true) {
                        if (cancelled[requestId] == true) {
                            emit(requestId, JSONObject().put("type", "error").put("message", "已取消"))
                            return@Thread
                        }
                        val n = reader.read(buf)
                        if (n < 0) break
                        if (n > 0) {
                            emit(requestId, JSONObject().put("type", "chunk").put("text", String(buf, 0, n)))
                        }
                    }
                    reader.close()
                }
                if (cancelled[requestId] == true) {
                    emit(requestId, JSONObject().put("type", "error").put("message", "已取消"))
                } else {
                    emit(requestId, JSONObject().put("type", "end"))
                }
            } catch (e: Exception) {
                val msg = e.message ?: e.javaClass.simpleName
                Log.w("AMI_HTTP", "request failed: $msg")
                emit(requestId, JSONObject().put("type", "error").put("message", msg))
            } finally {
                connections.remove(requestId)
                try {
                    conn?.disconnect()
                } catch (_: Exception) {
                }
            }
        }.start()
    }

    fun abort(requestId: String) {
        cancelled[requestId] = true
        try {
            connections[requestId]?.disconnect()
        } catch (_: Exception) {
        }
    }
}
