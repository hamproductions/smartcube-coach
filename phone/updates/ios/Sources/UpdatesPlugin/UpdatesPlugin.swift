import Capacitor
import CryptoKit
import Foundation

/// Runs before the first page: it decides whether the app starts with downloaded pages, and goes back when they do not report that they work.
@objc(UpdatesPlugin)
public class UpdatesPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "UpdatesPlugin"
    public let jsName = "Updates"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "prepare", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "works", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restart", returnType: CAPPluginReturnPromise)
    ]

    /// Raised when the pages need something from the shell that older shells do not have.
    private static let shell = 1
    private static let secondsToStart = 20
    private static let key = "updates"
    private let files = DispatchQueue(label: "updates")
    private let folder = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask)[0].appendingPathComponent("NoCloud/updates")
    private var state = UpdateState()
    private var installed = ""
    private var watch: Timer?

    override public func load() {
        installed = bridge?.config.appLocation.path ?? ""
        if let data = UserDefaults.standard.data(forKey: Self.key), let saved = try? JSONDecoder().decode(UpdateState.self, from: data) { state = saved }
        let version = decide()
        if !version.isEmpty { bridge?.setServerBasePath(home(version).path) }
    }

    private var build: String {
        let info = Bundle.main.infoDictionary
        return "\(info?["CFBundleShortVersionString"] ?? "") \(info?["CFBundleVersion"] ?? "")"
    }

    private func home(_ version: String) -> URL { folder.appendingPathComponent(version) }

    private func save() {
        if let data = try? JSONEncoder().encode(state) { UserDefaults.standard.set(data, forKey: Self.key) }
    }

    private func decide() -> String {
        let version = state.start(build: build) { FileManager.default.fileExists(atPath: self.home($0).appendingPathComponent("index.html").path) }
        save()
        watch?.invalidate()
        if version.isEmpty { return version }
        var waited = 0
        watch = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] timer in
            guard let self else { return timer.invalidate() }
            if UIApplication.shared.applicationState == .active { waited += 1 }
            if waited < Self.secondsToStart { return }
            timer.invalidate()
            CAPLog.print("Updates: \(version) did not start")
            self.state.fails()
            self.open()
        }
        return version
    }

    /// Starts again, with whatever comes now.
    private func open() {
        let version = decide()
        guard let bridge else { return }
        bridge.setServerBasePath(version.isEmpty ? installed : home(version).path)
        bridge.webView?.load(URLRequest(url: bridge.config.appStartServerURL))
    }

    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["shell": Self.shell, "build": self.build, "version": self.state.current, "next": self.state.next, "failed": self.state.failed])
        }
    }

    @objc func works(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.watch?.invalidate()
            self.state.works()
            self.save()
            call.resolve()
        }
    }

    @objc func restart(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve()
            self.open()
        }
    }

    /// Answers which files of a version are missing or damaged. When none are, the next start uses it.
    @objc func prepare(_ call: CAPPluginCall) {
        guard let version = call.getString("version"), Self.isName(version), let list = call.getArray("files") as? [[String: Any]] else { return call.reject("No version") }
        let wanted = list.compactMap { file in (file["path"] as? String).flatMap { path in (file["sha256"] as? String).map { (path, $0) } } }
        guard wanted.count == list.count, wanted.allSatisfy({ Self.isPath($0.0) }), wanted.contains(where: { $0.0 == "index.html" }) else { return call.reject("Bad list of files") }
        DispatchQueue.main.async {
            let kept = self.state.kept.union([version])
            self.files.async {
                for old in (try? FileManager.default.contentsOfDirectory(atPath: self.folder.path)) ?? [] where !kept.contains(old) { try? FileManager.default.removeItem(at: self.home(old)) }
                let missing = wanted.filter { path, sha256 in (try? Data(contentsOf: self.home(version).appendingPathComponent(path))).map(Self.hash) != sha256 }.map(\.0)
                DispatchQueue.main.async {
                    if missing.isEmpty {
                        _ = self.state.offer(version)
                        self.save()
                    }
                    call.resolve(["missing": missing])
                }
            }
        }
    }

    @objc func write(_ call: CAPPluginCall) {
        guard let version = call.getString("version"), Self.isName(version), let path = call.getString("path"), Self.isPath(path), let sha256 = call.getString("sha256"),
              let data = call.getString("data").flatMap({ Data(base64Encoded: $0) }) else { return call.reject("No file") }
        files.async {
            guard Self.hash(data) == sha256 else { return call.reject("Checksum of \(path) is wrong") }
            do {
                var target = self.home(version).appendingPathComponent(path)
                try FileManager.default.createDirectory(at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
                try data.write(to: target, options: .atomic)
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try? target.setResourceValues(values)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    private static func hash(_ data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }
    private static func isName(_ text: String) -> Bool { text.range(of: "^[0-9a-f]{8,64}$", options: .regularExpression) != nil }
    private static func isPath(_ text: String) -> Bool { text.range(of: "^[A-Za-z0-9_-][A-Za-z0-9._-]*(/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$", options: .regularExpression) != nil }
}
