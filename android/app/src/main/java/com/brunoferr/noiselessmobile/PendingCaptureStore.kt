package com.brunoferr.noiselessmobile

import android.content.Context
import org.json.JSONArray

/**
 * SharedPreferences-backed queue for captures created from the home screen widget.
 * Written by the widget process, read and cleared by the React Native app on foreground.
 */
object PendingCaptureStore {

    private const val PREFS_NAME = "noiseless_widget_prefs"
    private const val KEY_PENDING = "pending_captures"

    fun enqueue(context: Context, text: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existing = prefs.getString(KEY_PENDING, "[]") ?: "[]"
        val arr = JSONArray(existing)
        arr.put(text)
        prefs.edit().putString(KEY_PENDING, arr.toString()).apply()
    }

    /** Returns all pending captures as a JSON string and clears the queue. */
    fun readAndClear(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val json = prefs.getString(KEY_PENDING, "[]") ?: "[]"
        prefs.edit().remove(KEY_PENDING).apply()
        return json
    }
}
