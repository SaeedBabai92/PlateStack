package expo.modules.foodbarcode

import android.graphics.Bitmap
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

internal const val hasLabelModel = true

internal fun recognizeLabel(bitmap: Bitmap, rotation: Int): List<Map<String, Any>> {
  val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
  try {
    val text = Tasks.await(recognizer.process(InputImage.fromBitmap(bitmap, rotation)))
    // ML Kit may split the names and values of a table into separate blocks.
    // Return the line positions so the parser can join only aligned cells.
    return text.textBlocks.flatMap { block ->
      block.lines.mapNotNull { line ->
        val box = line.boundingBox ?: return@mapNotNull null
        mapOf("text" to line.text, "left" to box.left, "top" to box.top, "height" to box.height())
      }
    }
  } finally {
    recognizer.close()
  }
}
