package expo.modules.foodspeech

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Recognize one short food query using the phone's installed language model.
class FoodSpeechModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var recognizer: SpeechRecognizer? = null
  private var pending: Promise? = null
  private val timeout = Runnable { finish("ERR_SPEECH") }

  override fun definition() = ModuleDefinition {
    Name("FoodSpeech")

    AsyncFunction("listen") { locale: String, promise: Promise ->
      listen(locale, promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("cancel") {
      finish("ERR_CANCELLED")
    }.runOnQueue(Queues.MAIN)

    OnActivityEntersBackground { main.post { finish("ERR_CANCELLED") } }
    OnDestroy { main.post { finish("ERR_CANCELLED") } }
  }

  private fun listen(locale: String, promise: Promise) {
    finish("ERR_CANCELLED")
    pending = promise
    val context = appContext.reactContext
    if (context == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      return finish("ERR_UNAVAILABLE")
    }
    if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
      return finish("ERR_PERMISSION")
    }

    try {
      // The default recognizer can send audio online. Never fall back to it.
      if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(context)) return finish("ERR_UNAVAILABLE")
      val speech = SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
      recognizer = speech
      speech.setRecognitionListener(Listener(promise))
      val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
      }
      main.postDelayed(timeout, 15000)
      speech.startListening(intent)
    } catch (error: SecurityException) {
      finish("ERR_PERMISSION")
    } catch (error: RuntimeException) {
      finish("ERR_UNAVAILABLE")
    }
  }

  private fun finish(error: String? = null, text: String? = null) {
    val promise = pending ?: return
    pending = null
    main.removeCallbacks(timeout)
    if (error != null) recognizer?.cancel()
    recognizer?.destroy()
    recognizer = null
    if (error != null) promise.reject(error, "Speech recognition stopped", null)
    else promise.resolve(text)
  }

  private inner class Listener(private val request: Promise) : RecognitionListener {
    override fun onResults(results: Bundle) {
      // A cancelled request can still deliver a late callback.
      if (request !== pending) return
      val text = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim()
      if (text.isNullOrEmpty()) finish("ERR_SPEECH") else finish(text = text)
    }

    override fun onError(error: Int) {
      if (request !== pending) return
      when (error) {
        SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED,
        SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> finish("ERR_UNAVAILABLE")
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> finish("ERR_PERMISSION")
        else -> finish("ERR_SPEECH")
      }
    }

    override fun onReadyForSpeech(params: Bundle?) {}
    override fun onBeginningOfSpeech() {}
    override fun onRmsChanged(rmsdB: Float) {}
    override fun onBufferReceived(buffer: ByteArray?) {}
    override fun onEndOfSpeech() {}
    override fun onPartialResults(partialResults: Bundle?) {}
    override fun onEvent(eventType: Int, params: Bundle?) {}
  }
}
