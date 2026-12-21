package expo.modules.trainingpdf

import android.annotation.TargetApi
import android.content.ContentResolver
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Build
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.io.FileOutputStream
import kotlin.math.roundToInt
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive

internal class PdfFailure(val code: String) : Exception(code)

private const val MAX_BYTES = 32 * 1024 * 1024
private const val MAX_PAGES = 80
private const val MAX_TEXT = 600_000
private const val MAX_CELLS = 35_000
private const val IMAGE_EDGE = 2200

private fun getName(resolver: ContentResolver, uri: Uri): String {
  // Remote document providers may omit the display name or deny metadata queries.
  val name = try {
    resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
      if (it.moveToFirst()) it.getString(0) else null
    }
  } catch (_: RuntimeException) {
    null
  }
  return name?.takeIf { it.isNotBlank() }?.take(255) ?: "Program.pdf"
}

internal suspend fun readPdf(context: Context, uri: Uri): Map<String, Any> {
  if (uri.scheme != ContentResolver.SCHEME_CONTENT) throw PdfFailure("PDF_READ_ERROR")
  val resolver = context.contentResolver
  val name = getName(resolver, uri)
  // PdfRenderer needs a seekable descriptor. SAF providers can return pipes.
  // Unlink our cache entry immediately so process death cannot leave a PDF behind.
  val file = File.createTempFile("plan-", ".pdf", context.cacheDir)
  try {
    ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
      FileOutputStream(file).use { output ->
        file.delete()
        val input = resolver.openInputStream(uri) ?: throw PdfFailure("PDF_READ_ERROR")
        input.use {
          val buffer = ByteArray(64 * 1024)
          var size = 0
          while (true) {
            currentCoroutineContext().ensureActive()
            val n = it.read(buffer)
            if (n < 0) break
            size += n
            if (size > MAX_BYTES) throw PdfFailure("PDF_TOO_LARGE")
            output.write(buffer, 0, n)
          }
          if (size == 0) throw PdfFailure("PDF_READ_ERROR")
        }
      }
      val pdf = try {
        PdfRenderer(descriptor)
      } catch (_: SecurityException) {
        throw PdfFailure("PDF_ENCRYPTED")
      }
      return pdf.use { extractPages(it, name) }
    }
  } finally {
    file.delete()
  }
}

// Coordinates use a top-left origin, like the browser extractor. Both platforms
// share the JS routine that reconstructs table rows and wrapped exercise names.
private typealias Cell = Map<String, Any>
private data class PageText(val raw: String = "", val cells: List<Cell> = emptyList())

private suspend fun extractPages(pdf: PdfRenderer, name: String): Map<String, Any> {
  if (pdf.pageCount > MAX_PAGES) throw PdfFailure("PDF_TOO_LARGE")
  val pages = mutableListOf<Map<String, Any>>()
  var totalChars = 0
  var totalCells = 0
  var usedOcr = false
  var partial = false
  val recognizer = lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }
  try {
    for (index in 0 until pdf.pageCount) {
      currentCoroutineContext().ensureActive()
      val text = try {
        pdf.openPage(index).use { page ->
          val native = if (Build.VERSION.SDK_INT >= 35) nativeText(page) else PageText()
          val fragmented = native.cells.isEmpty() && Regex("(?m)^\\s*[A-Z]\\d{1,2}\\s*$").containsMatchIn(native.raw)
          if (!fragmented && native.raw.count { it.isLetter() } >= 24 && '\uFFFD' !in native.raw) {
            native
          } else {
            // A scanned page may still have a text footer. Try OCR even then.
            usedOcr = true
            val scan = try {
              scanPage(page, recognizer.value)
            } catch (cancelled: CancellationException) {
              throw cancelled
            } catch (_: Exception) {
              partial = true
              PageText()
            }
            if (scan.raw.isNotBlank() &&
                (fragmented || scan.raw.length > native.raw.length || '\uFFFD' in native.raw)) scan else native
          }
        }
      } catch (cancelled: CancellationException) {
        throw cancelled
      } catch (failure: PdfFailure) {
        throw failure
      } catch (_: Exception) {
        partial = true
        PageText()
      }
      if (text.raw.isBlank()) partial = true
      totalChars += text.raw.length
      totalCells += text.cells.size
      if (totalChars > MAX_TEXT || totalCells > MAX_CELLS) throw PdfFailure("PDF_TOO_LARGE")
      pages.add(mapOf("raw" to if (text.cells.isEmpty()) text.raw else "", "cells" to text.cells))
    }
  } finally {
    if (recognizer.isInitialized()) recognizer.value.close()
  }
  if (totalChars == 0) throw PdfFailure("PDF_NO_TEXT")
  return mapOf("name" to name, "pages" to pages, "ocr" to usedOcr, "partial" to partial)
}

@TargetApi(35)
private fun nativeText(page: PdfRenderer.Page): PageText {
  val entries = try {
    page.textContents
  } catch (_: RuntimeException) {
    return PageText()
  }
  if (entries.size > MAX_CELLS || entries.sumOf { it.text.length.toLong() } > MAX_TEXT) {
    throw PdfFailure("PDF_TOO_LARGE")
  }
  val raw = entries.joinToString("\n") { it.text.trim() }
  val lines = mutableListOf<Cell>()
  for (entry in entries) {
    val parts = entry.text.lines().map { it.trim() }.filter { it.isNotEmpty() }
    val bounds = entry.bounds
    // Some releases expose a single already ordered range for the whole page.
    if (bounds.size != parts.size || bounds.any { it.isEmpty }) {
      return PageText(raw)
    }
    parts.forEachIndexed { index, text ->
      val box = bounds[index]
      lines.add(mapOf("text" to text, "x" to box.left, "y" to box.centerY(),
        "width" to box.width(), "height" to box.height()))
    }
  }
  return PageText(raw, lines)
}

private fun scanPage(page: PdfRenderer.Page, recognizer: TextRecognizer): PageText {
  val scale = IMAGE_EDGE.toFloat() / maxOf(page.width, page.height)
  val width = (page.width * scale).roundToInt().coerceIn(1, IMAGE_EDGE)
  val height = (page.height * scale).roundToInt().coerceIn(1, IMAGE_EDGE)
  val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
  try {
    bitmap.eraseColor(Color.WHITE)
    page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
    val result = Tasks.await(recognizer.process(InputImage.fromBitmap(bitmap, 0)))
    val cells = mutableListOf<Cell>()
    for (block in result.textBlocks) for (line in block.lines) {
      val lineBox = line.boundingBox ?: continue
      // Use the line baseline for each word. Numbers, accents and descenders
      // otherwise move the individual word centres off the exercise row.
      val words = line.elements.filter { it.boundingBox != null && it.text.isNotBlank() }
      if (words.isEmpty()) {
        cells.add(mapOf("text" to line.text.trim(), "x" to lineBox.left, "y" to lineBox.exactCenterY(),
          "width" to lineBox.width(), "height" to lineBox.height()))
      }
      for (word in words) {
        val box = word.boundingBox ?: continue
        cells.add(mapOf("text" to word.text.trim(), "x" to box.left, "y" to lineBox.exactCenterY(),
          "width" to box.width(), "height" to lineBox.height(), "spaceBefore" to true))
      }
    }
    return PageText(result.text, cells)
  } finally {
    bitmap.recycle()
  }
}
