package com.brunoferr.noiselessmobile.widget

import android.content.Context
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.ImageButton
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.brunoferr.noiselessmobile.R
import com.brunoferr.noiselessmobile.PendingCaptureStore

class CaptureWidgetActivity : AppCompatActivity() {

    private lateinit var input: EditText
    private lateinit var sendBtn: ImageButton
    private lateinit var captureCard: View

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Soft input pushes the bottom sheet up
        window.setSoftInputMode(
            WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or
            WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE
        )

        setContentView(R.layout.activity_widget_capture)

        input = findViewById(R.id.capture_input)
        sendBtn = findViewById(R.id.capture_send_btn)
        captureCard = findViewById(R.id.capture_card)

        val overlay = findViewById<View>(R.id.capture_overlay)
        val baseBottomPadding = captureCard.paddingBottom

        // Keep the input card above the keyboard when IME opens.
        ViewCompat.setOnApplyWindowInsetsListener(overlay) { _, insets ->
            val imeBottom = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
            val systemBottom = insets.getInsets(WindowInsetsCompat.Type.systemBars()).bottom
            val keyboardInset = (imeBottom - systemBottom).coerceAtLeast(0)

            captureCard.setPadding(
                captureCard.paddingLeft,
                captureCard.paddingTop,
                captureCard.paddingRight,
                baseBottomPadding + keyboardInset
            )

            insets
        }

        // Dismiss when tapping the dim background
        overlay.setOnClickListener { finish() }
        // But taps inside the card should not propagate
        captureCard.setOnClickListener { /* consume */ }

        sendBtn.setOnClickListener { submitAndClose() }

        input.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                submitAndClose()
                true
            } else {
                false
            }
        }

        // Auto-focus and show keyboard
        input.requestFocus()
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
        imm.showSoftInput(input, InputMethodManager.SHOW_IMPLICIT)
    }

    private fun submitAndClose() {
        val text = input.text.toString().trim()
        if (text.isNotEmpty()) {
            PendingCaptureStore.enqueue(applicationContext, text)
        }
        finish()
    }

    override fun finish() {
        super.finish()
        // No slide animation — instant dismiss
        overridePendingTransition(0, 0)
    }
}
