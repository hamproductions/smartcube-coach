// CubeShell.app: the phone app without a window, for `check-updates.ts mac`. The installed pages are in its Resources, the store id is the first argument.
import AppKit
import Capacitor
import WebKit

NSApplication.shared.setActivationPolicy(.prohibited)
let store = WKWebsiteDataStore(forIdentifier: UUID(uuidString: CommandLine.arguments[1])!)
let bridge = Bridge(installed: Bundle.main.resourceURL!.appendingPathComponent("public"), nativeBridge: try! String(contentsOf: Bundle.main.url(forResource: "native-bridge", withExtension: "js")!, encoding: .utf8), store: store, plugin: UpdatesPlugin())
let awake = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "check-updates")
NSApplication.shared.run()
