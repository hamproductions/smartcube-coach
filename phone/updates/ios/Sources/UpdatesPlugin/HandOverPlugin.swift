import Capacitor
import UIKit

/// What a page inside an app cannot do by itself: hand over a file, and print.
@objc(HandOverPlugin)
public class HandOverPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HandOverPlugin"
    public let jsName = "HandOver"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "print", returnType: CAPPluginReturnPromise)
    ]

    @objc func save(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), let text = call.getString("text") else { return call.reject("No file") }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
        do { try Data(text.utf8).write(to: file, options: .atomic) } catch { return call.reject(error.localizedDescription) }
        DispatchQueue.main.async {
            guard let screen = self.bridge?.viewController else { return call.reject("No screen") }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            // An iPad shows it as a bubble, and without a place for it the app would end.
            sheet.popoverPresentationController?.sourceView = screen.view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: screen.view.bounds.midX, y: screen.view.bounds.midY, width: 0, height: 0)
            sheet.popoverPresentationController?.permittedArrowDirections = []
            sheet.completionWithItemsHandler = { _, isDone, _, _ in
                try? FileManager.default.removeItem(at: file)
                call.resolve(["isDone": isDone])
            }
            screen.present(sheet, animated: true)
        }
    }

    @objc func print(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let page = self.bridge?.webView else { return call.reject("No page") }
            let printer = UIPrintInteractionController.shared
            let info = UIPrintInfo.printInfo()
            info.jobName = call.getString("name") ?? "Cube Coach"
            printer.printInfo = info
            printer.printFormatter = page.viewPrintFormatter()
            let done: UIPrintInteractionController.CompletionHandler = { _, isDone, _ in call.resolve(["isDone": isDone]) }
            if UIDevice.current.userInterfaceIdiom == .pad {
                printer.present(from: CGRect(x: page.bounds.midX, y: page.bounds.midY, width: 0, height: 0), in: page, animated: true, completionHandler: done)
            } else {
                printer.present(animated: true, completionHandler: done)
            }
        }
    }
}
