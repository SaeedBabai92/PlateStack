package expo.modules.foodbarcode

import android.app.Activity
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.media.ExifInterface
import android.net.Uri
import android.provider.MediaStore
import androidx.core.content.FileProvider
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class LabelPhotoProvider : FileProvider()

// Use a full-size camera output, not the low-resolution thumbnail returned in extras.
internal class LabelPhotoContract : AppContextActivityResultContract<String, Boolean> {
  override fun createIntent(context: Context, input: String): Intent {
    val uri = Uri.parse(input)
    return Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
      putExtra(MediaStore.EXTRA_OUTPUT, uri)
      clipData = ClipData.newRawUri("label", uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
    }
  }

  override fun parseResult(input: String, resultCode: Int, intent: Intent?) =
    resultCode == Activity.RESULT_OK
}

internal fun labelCameraAvailable(activity: Activity): Boolean =
  hasLabelModel && Intent(MediaStore.ACTION_IMAGE_CAPTURE).resolveActivity(activity.packageManager) != null

internal fun clearLabelPhotos(context: Context) {
  // Recover temporary captures if Android killed the process while the camera was open.
  File(context.cacheDir, "label-photos").listFiles()?.forEach { it.delete() }
}

internal suspend fun captureLabel(
  context: Context,
  launcher: AppContextActivityResultLauncher<String, Boolean>
): List<Map<String, Any>>? {
  val directory = File(context.cacheDir, "label-photos")
  directory.mkdirs()
  val file = File.createTempFile("label-", ".jpg", directory)
  try {
    val uri = FileProvider.getUriForFile(context, context.packageName + ".labelphoto", file)
    if (!launcher.launch(uri.toString())) return null
    return withContext(Dispatchers.IO) { readLabel(file) }
  } finally {
    file.delete()
  }
}

private fun readLabel(file: File): List<Map<String, Any>> {
  // Limit memory on high-resolution phone cameras. Apply the camera's EXIF orientation.
  val options = BitmapFactory.Options().apply {
    inJustDecodeBounds = true
    inSampleSize = 1
  }
  BitmapFactory.decodeFile(file.path, options)
  val longest = maxOf(options.outWidth, options.outHeight)
  require(longest > 0) { "Invalid label photo" }
  while (longest / options.inSampleSize > 2560) options.inSampleSize *= 2
  options.inJustDecodeBounds = false
  val rotation = when (ExifInterface(file.path).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1)) {
    ExifInterface.ORIENTATION_ROTATE_90 -> 90
    ExifInterface.ORIENTATION_ROTATE_180 -> 180
    ExifInterface.ORIENTATION_ROTATE_270 -> 270
    else -> 0
  }
  val bitmap = requireNotNull(BitmapFactory.decodeFile(file.path, options))
  try {
    return recognizeLabel(bitmap, rotation)
  } finally {
    bitmap.recycle()
  }
}
