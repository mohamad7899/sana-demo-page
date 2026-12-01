package com.sanademo.android

import androidx.activity.ComponentActivity
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.GridLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

class MainActivity : ComponentActivity() {
    private lateinit var status: TextView
    private lateinit var previewGrid: GridLayout
    private val selectedImages = mutableListOf<Uri>()

    private val photoPicker = registerForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia(100)
    ) { uris ->
        selectedImages.clear()
        selectedImages.addAll(uris)
        showSelectedImages()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 32, 24, 24)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        val heading = TextView(this).apply {
            text = "SanaDemo • انتخاب تصاویر"
            textSize = 22f
            gravity = Gravity.CENTER
        }

        val explanation = TextView(this).apply {
            text = "فقط عکس‌هایی که خودتان از انتخاب‌گر رسمی اندروید انتخاب می‌کنید در این صفحه نمایش داده می‌شوند. هیچ تصویری بدون اقدام و تأیید شما ارسال نمی‌شود."
            textSize = 16f
            setPadding(0, 24, 0, 24)
        }

        val chooseButton = Button(this).apply {
            text = "انتخاب عکس‌ها"
            setOnClickListener {
                photoPicker.launch(
                    androidx.activity.result.PickVisualMediaRequest(
                        ActivityResultContracts.PickVisualMedia.ImageOnly
                    )
                )
            }
        }

        status = TextView(this).apply {
            text = "هنوز عکسی انتخاب نشده است."
            textSize = 15f
            setPadding(0, 16, 0, 16)
        }

        previewGrid = GridLayout(this).apply {
            columnCount = 3
            useDefaultMargins = true
        }

        val uploadInfo = TextView(this).apply {
            text = "ارسال به پنل مدیریت در مرحله بعد، پس از راه‌اندازی فضای ذخیره‌سازی امن و تأیید نهایی شما فعال می‌شود."
            textSize = 14f
            setPadding(0, 24, 0, 0)
        }

        root.addView(heading)
        root.addView(explanation)
        root.addView(chooseButton)
        root.addView(status)
        root.addView(previewGrid)
        root.addView(uploadInfo)
        setContentView(root)
    }

    private fun showSelectedImages() {
        previewGrid.removeAllViews()
        selectedImages.forEach { uri ->
            val image = ImageView(this).apply {
                layoutParams = ViewGroup.LayoutParams(220, 220)
                scaleType = ImageView.ScaleType.CENTER_CROP
                setImageURI(uri)
                contentDescription = "تصویر انتخاب‌شده توسط کاربر"
            }
            previewGrid.addView(image)
        }
        status.text = if (selectedImages.isEmpty()) {
            "هیچ عکسی انتخاب نشد."
        } else {
            "${selectedImages.size} عکس انتخاب شده است."
        }
    }
}
