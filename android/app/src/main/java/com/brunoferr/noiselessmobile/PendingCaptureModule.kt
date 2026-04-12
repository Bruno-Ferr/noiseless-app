package com.brunoferr.noiselessmobile

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class PendingCaptureModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "PendingCapture"

    /**
     * Called from JS when the app comes to the foreground.
     * Resolves with a JSON string — an array of pending capture strings.
     * The queue is cleared atomically on read.
     */
    @ReactMethod
    fun readAndClearPending(promise: Promise) {
        try {
            val json = PendingCaptureStore.readAndClear(reactContext)
            promise.resolve(json)
        } catch (e: Exception) {
            promise.reject("READ_ERROR", e.message, e)
        }
    }
}
