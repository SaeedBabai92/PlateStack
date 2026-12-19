package expo.modules.foodbarcode

import android.graphics.Bitmap

internal const val hasLabelModel = false

internal fun recognizeLabel(bitmap: Bitmap, rotation: Int): List<Map<String, Any>> =
  error("Nutrition label model unavailable in this build")
