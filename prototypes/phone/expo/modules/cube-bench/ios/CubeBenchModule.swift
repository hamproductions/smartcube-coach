import ExpoModulesCore
import UIKit

public class CubeBenchModule: Module {
  public func definition() -> ModuleDefinition {
    Name("CubeBench")
    Events("packet", "located", "finish")

    Function("watch") {
      DispatchQueue.main.async {
        let size = CGSize(width: 430, height: 860)
        for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
          scene.sizeRestrictions?.minimumSize = size
          scene.sizeRestrictions?.maximumSize = size
        }
      }
      let root = { UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow?.rootViewController?.view }.first }
      CubeBench.shared.watch(root) { self.sendEvent("located", ["value": ""]) }
    }
    Function("play") { (json: String) in
      CubeBench.shared.play(json: Data(json.utf8), onPacket: { hex in
        DispatchQueue.main.async { self.sendEvent("packet", ["value": hex]) }
      }, onFinish: { self.sendEvent("finish", ["value": ""]) })
    }
    Function("save") { (page: String) in
      CubeBench.shared.save(page: page)
      exit(0)
    }
  }
}
