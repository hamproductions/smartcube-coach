import Capacitor
import UIKit

@objc(CubeBenchPlugin)
public class CubeBenchPlugin: CAPPlugin, CAPBridgedPlugin {
  public let identifier = "CubeBenchPlugin"
  public let jsName = "CubeBench"
  public let pluginMethods: [CAPPluginMethod] = [
    CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
  ]

  public override func load() {
    guard CubeBench.shared.enabled else { return }
    DispatchQueue.main.async {
      let size = CGSize(width: 430, height: 860)
      for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
        scene.sizeRestrictions?.minimumSize = size
        scene.sizeRestrictions?.maximumSize = size
      }
    }
    CubeBench.shared.watch({ [weak self] in self?.bridge?.viewController?.view }) { [weak self] in
      self?.notifyListeners("located", data: ["value": ""], retainUntilConsumed: true)
    }
  }

  @objc func play(_ call: CAPPluginCall) {
    guard let url = Bundle.main.url(forResource: "stream", withExtension: "json", subdirectory: "public"), let json = try? Data(contentsOf: url) else { return call.reject("no stream") }
    CubeBench.shared.play(json: json, onPacket: { hex in
      DispatchQueue.main.async { self.notifyListeners("packet", data: ["value": hex]) }
    }, onFinish: {
      DispatchQueue.main.async { self.notifyListeners("finish", data: ["value": ""]) }
    })
    call.resolve()
  }

  @objc func stop(_ call: CAPPluginCall) { CubeBench.shared.stop(); call.resolve() }

  @objc func save(_ call: CAPPluginCall) {
    CubeBench.shared.save(page: call.getString("page") ?? "{}")
    exit(0)
  }
}
