package expo.modules.foodbarcode

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import com.google.zxing.client.android.Intents
import com.journeyapps.barcodescanner.ScanOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

private class BarcodeContract : AppContextActivityResultContract<String, String?> {
  override fun createIntent(context: Context, input: String): Intent {
    val options = ScanOptions()
    options.setDesiredBarcodeFormats(ScanOptions.EAN_8, ScanOptions.EAN_13, ScanOptions.UPC_A)
    options.setPrompt(input)
    options.setBeepEnabled(false)
    options.setBarcodeImageEnabled(false)
    options.setOrientationLocked(false)
    return options.createScanIntent(context)
  }

  override fun parseResult(input: String, resultCode: Int, intent: Intent?): String? {
    if (resultCode != Activity.RESULT_OK) return null
    // Keep leading zeroes. The search form checks the EAN checksum too.
    val code = intent?.getStringExtra(Intents.Scan.RESULT)
    return code?.takeIf { it.matches(Regex("[0-9]{8}|[0-9]{12,13}")) }
  }
}

class FoodBarcodeModule : Module() {
  private var launcher: AppContextActivityResultLauncher<String, String?>? = null
  private var labelLauncher: AppContextActivityResultLauncher<String, Boolean>? = null
  private var labelJob: Job? = null
  private var pending: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("FoodBarcode")

    RegisterActivityContracts {
      launcher = registerForActivityResult(BarcodeContract())
      labelLauncher = registerForActivityResult(LabelPhotoContract())
      appContext.reactContext?.let { clearLabelPhotos(it) }
    }

    AsyncFunction("canScanLabel") {
      labelLauncher != null && appContext.currentActivity?.let { labelCameraAvailable(it) } == true
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("scanLabel") { promise: Promise ->
      val camera = labelLauncher
      val activity = appContext.currentActivity
      if (camera == null || activity == null || pending != null || !labelCameraAvailable(activity)) {
        promise.reject("ERR_UNAVAILABLE", "Camera unavailable", null)
      } else if (activity.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
        promise.reject("ERR_PERMISSION", "Camera permission required", null)
      } else {
        pending = promise
        val context = activity.applicationContext
        labelJob = appContext.mainQueue.launch {
          try {
            val result = captureLabel(context, camera)
            if (pending === promise) promise.resolve(result)
          } catch (cancelled: CancellationException) {
            if (pending === promise) promise.resolve(null)
            throw cancelled
          } catch (error: Exception) {
            if (pending === promise) promise.reject("ERR_OCR", "Could not read label", error)
          } finally {
            if (pending === promise) pending = null
          }
        }
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("canScan") {
      launcher != null && appContext.currentActivity?.packageManager
        ?.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY) == true
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("scan") { prompt: String, promise: Promise ->
      val camera = launcher
      val activity = appContext.currentActivity
      if (camera == null || activity == null || pending != null) {
        promise.reject("ERR_UNAVAILABLE", "Camera unavailable", null)
      } else if (activity.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
        promise.reject("ERR_PERMISSION", "Camera permission required", null)
      } else {
        pending = promise
        try {
          // Opening the camera pauses the diary. Wait for the result or Android Back.
          camera.launch(prompt) { result ->
            if (pending === promise) {
              pending = null
              promise.resolve(result)
            }
          }
        } catch (error: RuntimeException) {
          pending = null
          promise.reject("ERR_UNAVAILABLE", "Could not open camera", error)
        }
      }
    }.runOnQueue(Queues.MAIN)

    OnDestroy {
      pending?.resolve(null)
      pending = null
      labelJob?.cancel()
    }
  }
}
