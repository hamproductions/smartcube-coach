// What the update plugin uses of Capacitor and UIKit, with the same names and the same order of calls, so that the real plugin runs on a Mac.
// Taken from Capacitor 9.2.1 (MIT): CAPPlugin+LoadInstance, CapacitorBridge.init, setServerBasePath, handleJSCall, toJs, JSExport.
import Foundation
import WebKit

public typealias PluginCallResultData = [String: Any]
public let CAPPluginReturnPromise = "promise"

public class CAPPluginMethod: NSObject {
    public let name: String, returnType: String
    public init(name: String, returnType: String) { self.name = name; self.returnType = returnType }
}

public class CAPPluginCall: NSObject {
    let options: [String: Any], done: (Bool, PluginCallResultData) -> Void
    init(options: [String: Any], done: @escaping (Bool, PluginCallResultData) -> Void) { self.options = options; self.done = done }
    public func getString(_ key: String) -> String? { options[key] as? String }
    public func getArray(_ key: String) -> [Any]? { options[key] as? [Any] }
    public func resolve(_ data: PluginCallResultData = [:]) { done(true, data) }
    public func reject(_ message: String) { done(false, ["message": message]) }
}

public struct InstanceConfiguration {
    public var appLocation: URL
    public let appStartServerURL = URL(string: "capacitor://localhost")!
}

public protocol CAPBridgeProtocol: AnyObject {
    var config: InstanceConfiguration { get }
    var webView: WKWebView? { get }
    func setServerBasePath(_ path: String)
}

open class CAPPlugin: NSObject {
    public weak var bridge: CAPBridgeProtocol?
    open func load() {}
}

public protocol CAPBridgedPlugin {
    var identifier: String { get }
    var jsName: String { get }
    var pluginMethods: [CAPPluginMethod] { get }
}

public enum CAPLog { public static func print(_ items: Any...) { Swift.print(items.map { "\($0)" }.joined(separator: " ")) } }

public class UIApplication {
    public enum State { case active, background }
    @MainActor public static let shared = UIApplication()
    public var applicationState = State.active
}

/// The bridge: plugins are loaded before the first page, then the page comes from the folder of `config.appLocation`.
public class Bridge: NSObject, CAPBridgeProtocol, WKScriptMessageHandler, WKURLSchemeHandler {
    public private(set) var config: InstanceConfiguration
    public private(set) var webView: WKWebView?
    private let plugin: CAPPlugin & CAPBridgedPlugin
    private var folder: URL

    public init(installed: URL, nativeBridge: String, store: WKWebsiteDataStore, plugin: CAPPlugin & CAPBridgedPlugin) {
        self.plugin = plugin
        config = InstanceConfiguration(appLocation: installed)
        folder = installed
        super.init()
        let settings = WKWebViewConfiguration()
        settings.websiteDataStore = store
        // Without a window WebKit freezes the page after a few seconds.
        settings.preferences.inactiveSchedulingPolicy = .none
        settings.setURLSchemeHandler(self, forURLScheme: "capacitor")
        let names = ["addListener", "removeListener", "removeAllListeners"] + plugin.pluginMethods.map(\.name)
        let header = "{name: '\(plugin.jsName)', methods: [\(names.map { "{name: '\($0)', rtype: 'promise'}" }.joined(separator: ","))]}"
        for script in ["window.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: {} }; window.WEBVIEW_SERVER_URL = 'capacitor://localhost';", nativeBridge, "window.Capacitor.PluginHeaders = [\(header)];"] {
            settings.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        settings.userContentController.add(self, name: "bridge")
        webView = WKWebView(frame: CGRect(x: 0, y: 0, width: 820, height: 1180), configuration: settings)
        plugin.bridge = self
        plugin.load()
        guard FileManager.default.fileExists(atPath: folder.appendingPathComponent("index.html").path) else { fatalError("Unable to load \(folder.path)") }
        webView?.load(URLRequest(url: config.appStartServerURL))
    }

    public func setServerBasePath(_ path: String) {
        let url = URL(fileURLWithPath: path, isDirectory: true)
        guard FileManager.default.fileExists(atPath: url.path) else { return }
        config.appLocation = url
        folder = url
    }

    public func userContentController(_: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let call = message.body as? [String: Any], let id = call["callbackId"] as? String, let method = call["methodName"] as? String, call["pluginId"] as? String == plugin.jsName else { return }
        let answer = CAPPluginCall(options: call["options"] as? [String: Any] ?? [:]) { [weak self] isDone, data in
            let json = String(data: try! JSONSerialization.data(withJSONObject: data), encoding: .utf8)!
            DispatchQueue.main.async { self?.webView?.evaluateJavaScript("window.Capacitor.fromNative({ callbackId: '\(id)', pluginId: 'Updates', methodName: '\(method)', save: false, success: \(isDone), \(isDone ? "data" : "error"): \(json) })") }
        }
        DispatchQueue(label: "bridge").async { [plugin] in _ = plugin.perform(NSSelectorFromString("\(method):"), with: answer) }
    }

    public func webView(_: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!, path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "wasm": "application/wasm", "svg": "image/svg+xml"]
        let data = try? Data(contentsOf: folder.appendingPathComponent(path))
        task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: nil, headerFields: ["Content-Type": types[(path as NSString).pathExtension] ?? "application/octet-stream", "Cache-Control": "no-cache"])!)
        task.didReceive(data ?? Data())
        task.didFinish()
    }

    public func webView(_: WKWebView, stop _: WKURLSchemeTask) {}
}
