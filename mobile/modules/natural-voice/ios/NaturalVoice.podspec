require 'digest'
require 'fileutils'
require 'tmpdir'

# sherpa-onnx is only published as a file of its GitHub releases. Pods/ is left
# out of the fingerprint.
version = '2.0.4'
sha256 = '0b32e79eb69e2bca443ec173a84045e91415293eb772abc64822097f0d5d5c15'
folder = File.join(__dir__, 'Pods', version)
unless File.exist?(folder)
  url = "https://github.com/k2-fsa/sherpa-onnx/releases/download/xcframework/sherpa-onnx-v#{version}-ios-shared-onnxruntime-static.xcframework.zip"
  Dir.mktmpdir do |temp|
    zip = File.join(temp, 'sherpa-onnx.zip')
    system('curl', '-fsSL', url, '-o', zip) or raise "Could not download #{url}"
    raise "#{url} has changed" unless Digest::SHA256.file(zip).hexdigest == sha256
    system('unzip', '-q', zip, '-d', File.join(temp, version)) or raise "Could not unpack #{zip}"
    FileUtils.mkdir_p(File.dirname(folder))
    FileUtils.mv(File.join(temp, version), folder)
  end
end

Pod::Spec.new do |s|
  s.name = 'NaturalVoice'
  s.version = '1.0.0'
  s.summary = 'Speech made on the phone by the Supertonic model'
  s.license = 'MIT'
  s.author = 'OpenPanda'
  s.homepage = 'https://github.com/Zeroupper/openpanda'
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { git: 'https://github.com/Zeroupper/openpanda.git' }
  s.static_framework = true
  s.source_files = '*.swift'
  s.vendored_frameworks = "Pods/#{version}/SherpaOnnxC.xcframework"
  s.dependency 'ExpoModulesCore'
end
