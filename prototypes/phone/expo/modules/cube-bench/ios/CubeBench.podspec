Pod::Spec.new do |s|
  s.name = 'CubeBench'
  s.version = '1.0.0'
  s.summary = 'Replays recorded cube packets and times them on screen'
  s.homepage = 'https://localhost'
  s.license = 'MIT'
  s.author = 'smartcube-coach'
  s.source = { git: '' }
  s.platforms = { :ios => '15.1' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '*.swift'
  s.dependency 'ExpoModulesCore'
end
