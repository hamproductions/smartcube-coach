Pod::Spec.new do |s|
  s.name = 'CubeBench'
  s.version = '1.0.0'
  s.summary = 'Replays recorded cube packets and times them on screen'
  s.homepage = 'https://localhost'
  s.license = 'MIT'
  s.authors = 'smartcube-coach'
  s.source = { :path => '.' }
  s.source_files = 'ios/*.swift'
  s.ios.deployment_target = '16.0'
  s.swift_version = '5.9'
  s.dependency 'Capacitor'
end
