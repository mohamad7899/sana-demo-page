package com.sanademo.android

import android.Manifest
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.Button
import android.widget.GridView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat

class MainActivity : ComponentActivity() {
    private lateinit var status: TextView
    private lateinit var galleryGrid: GridView
    private val imageUris = mutableListOf<Uri>()

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        // Android 14+ may grant full image access or selected-photo access.
        loadPermittedImages()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(20, 24, 20, 20)
        }

        val heading = TextView(this).apply {
            text = "SanaDemo • گالری تصاویر"
            textSize = 22f
            gravity = Gravity.CENTER
        }

        val explanation = TextView(this).apply {
            text = "برای نمایش تصاویر، درخواست رسمی اندروید نمایش داده می‌شود. در Android 14 و جدیدتر ممکن است بتوانید دسترسی به همه تصاویر یا فقط تصاویر انتخابی را بدهید. تصاویر فقط روی همین گوشی نمایش داده می‌شوند و این نسخه چیزی را به سرور ارسال نمی‌کند."
            textSize = 15f
            setPadding(0, 20, 0, 16)
        }

        val permissionButton = Button(this).apply {
            text = "درخواست مجوز و نمایش تصاویر"
            setOnClickListener { requestGalleryPermission() }
        }

        val refreshButton = Button(this).apply {
            text = "بررسی دوباره مجوز و تازه‌سازی"
            setOnClickListener { loadPermittedImages() }
        }

        status = TextView(this).apply {
            text = "برای شروع، درخواست مجوز را انتخاب کنید."
            textSize = 14f
            setPadding(0, 12, 0, 12)
        }

        galleryGrid = GridView(this).apply {
            numColumns = 3
            horizontalSpacing = 6
            verticalSpacing = 6
            stretchMode = GridView.STRETCH_COLUMN_WIDTH
            clipToPadding = false
        }

        content.addView(heading)
        content.addView(explanation)
        content.addView(permissionButton)
        content.addView(refreshButton)
        content.addView(status)
        content.addView(galleryGrid, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            1f
        ))

        // Keep the grid as the weighted child of the root layout.
        // GridView scrolls internally; wrapping it in ScrollView would collapse
        // its measured height and hide the gallery items.
        setContentView(content)

        if (hasAnyGalleryPermission()) {
            loadPermittedImages()
        }
    }

    private fun requestedGalleryPermissions(): Array<String> {
        return when {
            Build.VERSION.SDK_INT >= 34 -> arrayOf(
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED
            )
            Build.VERSION.SDK_INT >= 33 -> arrayOf(
                Manifest.permission.READ_MEDIA_IMAGES
            )
            else -> arrayOf(
                Manifest.permission.READ_EXTERNAL_STORAGE
            )
        }
    }

    private fun requestGalleryPermission() {
        val missing = requestedGalleryPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }

        if (missing.isEmpty()) {
            loadPermittedImages()
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun hasAnyGalleryPermission(): Boolean {
        return requestedGalleryPermissions().any {
            ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED
        }
    }

    private fun loadPermittedImages() {
        imageUris.clear()

        if (!hasAnyGalleryPermission()) {
            galleryGrid.adapter = GalleryAdapter()
            status.text = "مجوز تصاویر داده نشده است. برای ادامه، درخواست مجوز را انتخاب کنید."
            return
        }

        val collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        val projection = arrayOf(MediaStore.Images.Media._ID)
        val sortOrder = "${MediaStore.Images.Media.DATE_ADDED} DESC"

        var cursor: Cursor? = null
        try {
            cursor = contentResolver.query(
                collection,
                projection,
                null,
                null,
                sortOrder
            )

            cursor?.use { result ->
                val idColumn = result.getColumnIndexOrThrow(MediaStore.Images.Media._ID)
                while (result.moveToNext()) {
                    val id = result.getLong(idColumn)
                    imageUris.add(
                        Uri.withAppendedPath(collection, id.toString())
                    )
                }
            }

            galleryGrid.adapter = GalleryAdapter()
            status.text = if (imageUris.isEmpty()) {
                "تصویر قابل‌دسترسی پیدا نشد. ممکن است دسترسی محدود باشد یا گالری خالی باشد."
            } else {
                "${imageUris.size} تصویر در محدوده مجوز فعلی قابل‌مشاهده است."
            }
        } catch (_: SecurityException) {
            galleryGrid.adapter = GalleryAdapter()
            status.text = "دسترسی تصاویر تغییر کرده است. مجوز را دوباره بررسی کنید."
        } catch (_: Exception) {
            galleryGrid.adapter = GalleryAdapter()
            status.text = "خواندن فهرست تصاویر ممکن نشد. دوباره تلاش کنید."
        }
    }

    private inner class GalleryAdapter : BaseAdapter() {
        override fun getCount(): Int = imageUris.size
        override fun getItem(position: Int): Uri = imageUris[position]
        override fun getItemId(position: Int): Long = position.toLong()

        override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
            val image = (convertView as? ImageView) ?: ImageView(this@MainActivity).apply {
                layoutParams = GridView.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    120
                )
                scaleType = ImageView.ScaleType.CENTER_CROP
                adjustViewBounds = true
            }

            image.setImageURI(getItem(position))
            image.contentDescription = "تصویر موجود در محدوده مجوز داده‌شده"
            return image
        }
    }
}
