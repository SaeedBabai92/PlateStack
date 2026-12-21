package expo.modules.trainingpdf

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.Promise
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private class PdfDocument : AppContextActivityResultContract<String, Uri?> {
  override fun createIntent(context: Context, input: String): Intent =
    Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = input
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }

  override fun parseResult(input: String, resultCode: Int, intent: Intent?): Uri? =
    if (resultCode == Activity.RESULT_OK) intent?.data else null
}

class TrainingPdfModule : Module() {
  private var picker: AppContextActivityResultLauncher<String, Uri?>? = null
  private var pending: Promise? = null
  private var job: Job? = null

  override fun definition() = ModuleDefinition {
    Name("TrainingPdf")

    RegisterActivityContracts {
      picker = registerForActivityResult(PdfDocument())
    }

    AsyncFunction("pickPdf") { promise: Promise ->
      val launcher = picker
      val context = appContext.currentActivity?.applicationContext
      if (launcher == null || context == null) {
        promise.reject("PDF_UNAVAILABLE", "File picker unavailable", null)
      } else if (pending != null) {
        promise.reject("PDF_BUSY", "A PDF import is already in progress", null)
      } else {
        pending = promise
        job = appContext.mainQueue.launch {
          try {
            val uri = launcher.launch("application/pdf")
            val result = uri?.let { withContext(Dispatchers.IO) { readPdf(context, it) } }
            if (pending === promise) promise.resolve(result)
          } catch (cancelled: CancellationException) {
            if (pending === promise) promise.resolve(null)
            throw cancelled
          } catch (failure: Exception) {
            // Do not expose the selected URI, file path or any text in error messages.
            val code = (failure as? PdfFailure)?.code ?: "PDF_READ_ERROR"
            if (pending === promise) promise.reject(code, "Could not import PDF", null)
          } finally {
            if (pending === promise) pending = null
          }
        }
      }
    }.runOnQueue(Queues.MAIN)

    OnDestroy {
      pending?.resolve(null)
      pending = null
      job?.cancel()
    }
  }
}
