import ExpoModulesCore
import SherpaOnnxC

struct Line: Record {
  @Field var text: String = ""
  @Field var language: String = ""
  @Field var voice: Int = 0
  @Field var speed: Double = 1
  @Field var steps: Int = 5
  @Field var threads: Int = 2
}

struct Failure: LocalizedError {
  let errorDescription: String?
  init(_ message: String) { errorDescription = message }
}

/** Speech made on the phone by the Supertonic model. */
public class NaturalVoiceModule: Module {
  // One at a time, and never in the way of the other modules.
  private let queue = DispatchQueue(label: "openpanda.natural-voice", qos: .userInitiated)
  private var model: OpaquePointer?

  private let folder = FileManager.default
    .urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("voices", isDirectory: true)

  public func definition() -> ModuleDefinition {
    Name("NaturalVoice")

    Function("files") {
      (try? FileManager.default.contentsOfDirectory(atPath: self.folder.path)) ?? []
    }

    /** Moves the downloaded `uri` in with the others. */
    AsyncFunction("keep") { (uri: URL, name: String) in
      try FileManager.default.createDirectory(at: self.folder, withIntermediateDirectories: true)
      var folder = self.folder
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try folder.setResourceValues(values)
      try FileManager.default.moveItem(at: uri, to: folder.appendingPathComponent(name))
    }.runOnQueue(queue)

    /** Writes `line` to the file `uri` as a WAV and returns its seconds. */
    AsyncFunction("say") { (line: Line, uri: URL) -> Double in
      let model = try self.model ?? self.open(threads: line.threads)
      self.model = model
      return try write(line, with: model, to: uri)
    }.runOnQueue(queue)

    AsyncFunction("delete") {
      self.close()
      if FileManager.default.fileExists(atPath: self.folder.path) {
        try FileManager.default.removeItem(at: self.folder)
      }
    }.runOnQueue(queue)

    OnDestroy {
      self.queue.async { self.close() }
    }
  }

  private func close() {
    model.map(SherpaOnnxDestroyOfflineTts)
    model = nil
  }

  private func open(threads: Int) throws -> OpaquePointer {
    let strings = CStrings()
    // The model itself crashes the app without them.
    func path(_ name: String) throws -> UnsafePointer<CChar> {
      let path = folder.appendingPathComponent(name).path
      guard FileManager.default.fileExists(atPath: path) else { throw Failure("\(name) is missing") }
      return strings.copy(path)
    }
    var config = SherpaOnnxOfflineTtsConfig()
    config.model.num_threads = Int32(threads)
    config.model.provider = strings.copy("cpu")
    config.model.supertonic = SherpaOnnxOfflineTtsSupertonicModelConfig(
      duration_predictor: try path("duration_predictor.int8.onnx"),
      text_encoder: try path("text_encoder.int8.onnx"),
      vector_estimator: try path("vector_estimator.int8.onnx"),
      vocoder: try path("vocoder.int8.onnx"),
      tts_json: try path("tts.json"),
      unicode_indexer: try path("unicode_indexer.bin"),
      voice_style: try path("voice.bin")
    )
    guard let model = withExtendedLifetime(strings, { SherpaOnnxCreateOfflineTts(&config) }) else {
      throw Failure("Could not open the voices")
    }
    return model
  }
}

private func write(_ line: Line, with model: OpaquePointer, to uri: URL) throws -> Double {
  let strings = CStrings()
  var config = SherpaOnnxGenerationConfig()
  config.sid = Int32(line.voice)
  config.speed = Float(line.speed)
  config.num_steps = Int32(line.steps)
  config.silence_scale = 0.2
  config.extra = strings.copy("{\"lang\":\"\(line.language)\"}")
  guard let audio = withExtendedLifetime(strings, {
    SherpaOnnxOfflineTtsGenerateWithConfig(model, line.text, &config, nil, nil)
  }) else {
    throw Failure("Could not make the speech")
  }
  defer { SherpaOnnxDestroyOfflineTtsGeneratedAudio(audio) }
  let rate = audio.pointee.sample_rate
  let samples = withoutSilence(
    UnsafeBufferPointer(start: audio.pointee.samples, count: Int(audio.pointee.n)),
    margin: Int(rate) / 20
  )
  guard SherpaOnnxWriteWave(samples.baseAddress, Int32(samples.count), rate, uri.path) == 1 else {
    throw Failure("Could not save the speech")
  }
  return Double(samples.count) / Double(rate)
}

/** The model starts and ends with about half a second of silence. */
private func withoutSilence(
  _ samples: UnsafeBufferPointer<Float>, margin: Int
) -> UnsafeBufferPointer<Float> {
  let isLoud = { (sample: Float) in abs(sample) > 0.01 }
  guard let first = samples.firstIndex(where: isLoud), let last = samples.lastIndex(where: isLoud)
  else { return samples }
  return UnsafeBufferPointer(
    rebasing: samples[max(first - margin, 0)..<min(last + margin, samples.count)])
}

/** Strings for the model, freed together with this. */
private class CStrings {
  private var copies: [UnsafeMutablePointer<CChar>] = []
  func copy(_ string: String) -> UnsafePointer<CChar> {
    let copy = strdup(string)!
    copies.append(copy)
    return UnsafePointer(copy)
  }
  deinit { copies.forEach { free($0) } }
}
