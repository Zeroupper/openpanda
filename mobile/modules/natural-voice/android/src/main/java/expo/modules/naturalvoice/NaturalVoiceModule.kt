package expo.modules.naturalvoice

import android.net.Uri
import androidx.core.net.toFile
import com.k2fsa.sherpa.onnx.GeneratedAudio
import com.k2fsa.sherpa.onnx.GenerationConfig
import com.k2fsa.sherpa.onnx.OfflineTts
import com.k2fsa.sherpa.onnx.OfflineTtsConfig
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig
import com.k2fsa.sherpa.onnx.OfflineTtsSupertonicModelConfig
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.withContext

class Line : Record {
  @Field val text: String = ""
  @Field val language: String = ""
  @Field val voice: Int = 0
  @Field val speed: Float = 1f
  @Field val steps: Int = 5
  @Field val threads: Int = 2
}

/** Speech made on the phone by the Supertonic model. */
class NaturalVoiceModule : Module() {
  // One at a time, and never in the way of the other modules.
  private val executor = Executors.newSingleThreadExecutor()
  private val thread = executor.asCoroutineDispatcher()
  private var model: OfflineTts? = null

  /** Out of the phone's backup: that has no room for it and would skip the
   * learner's progress as well. */
  private val folder: File
    get() = File(appContext.reactContext?.noBackupFilesDir ?: throw Exceptions.ReactContextLost(), "voices")

  override fun definition() = ModuleDefinition {
    Name("NaturalVoice")

    Function("files") { folder.list().orEmpty().toList() }

    /** Moves the downloaded `uri` in with the others. */
    AsyncFunction("keep") Coroutine { uri: Uri, name: String ->
      withContext(thread) {
        folder.mkdirs()
        check(uri.toFile().renameTo(File(folder, name))) { "Could not keep $name" }
      }
    }

    /** Writes `line` to the file `uri` as a WAV and returns its seconds. */
    AsyncFunction("say") Coroutine { line: Line, uri: Uri ->
      withContext(thread) {
        val generated = (model ?: open(line.threads).also { model = it }).generateWithConfig(
          line.text,
          GenerationConfig(
            sid = line.voice,
            speed = line.speed,
            numSteps = line.steps,
            extra = mapOf("lang" to line.language),
          ),
        )
        val audio = generated.withoutSilence()
        check(audio.save(uri.toFile().path)) { "Could not save the speech" }
        audio.samples.size.toDouble() / audio.sampleRate
      }
    }

    AsyncFunction("delete") Coroutine { ->
      withContext(thread) {
        close()
        check(folder.deleteRecursively()) { "Could not delete the voices" }
      }
    }

    OnDestroy {
      executor.execute { close() }
      executor.shutdown()
    }
  }

  private fun close() {
    model?.free()
    model = null
  }

  private fun open(threads: Int): OfflineTts {
    // The model itself crashes the app without them.
    fun path(name: String) =
      File(folder, name).also { check(it.exists()) { "$name is missing" } }.path
    return OfflineTts(
      config = OfflineTtsConfig(
        OfflineTtsModelConfig(
          supertonic = OfflineTtsSupertonicModelConfig(
            durationPredictor = path("duration_predictor.int8.onnx"),
            textEncoder = path("text_encoder.int8.onnx"),
            vectorEstimator = path("vector_estimator.int8.onnx"),
            vocoder = path("vocoder.int8.onnx"),
            ttsJson = path("tts.json"),
            unicodeIndexer = path("unicode_indexer.bin"),
            voiceStyle = path("voice.bin"),
          ),
          numThreads = threads,
        ),
      ),
    )
  }
}

/** The model starts and ends with about half a second of silence. */
private fun GeneratedAudio.withoutSilence(): GeneratedAudio {
  val isLoud = { sample: Float -> abs(sample) > 0.01f }
  val margin = sampleRate / 20
  val from = (samples.indexOfFirst(isLoud) - margin).coerceAtLeast(0)
  val to = (samples.indexOfLast(isLoud) + margin).coerceIn(from, samples.size)
  return GeneratedAudio(samples.copyOfRange(from, to), sampleRate)
}
