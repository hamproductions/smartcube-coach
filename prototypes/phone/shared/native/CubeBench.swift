import Foundation
import UIKit

/// Plays recorded cube packets with their recorded timing and times when each turn becomes a changed pixel.
/// It photographs only this app itself, so it needs no permission. Two cameras: `view` uses UIKit and sees web content,
/// `window` reads the app's own window on the Mac and sees native GPU layers. BENCH_CALIBRATE compares the two.
final class CubeBench {
  static let shared = CubeBench()

  struct Packet: Decodable { let t: Double; let hex: String; let turns: Int }
  struct Stream: Decodable { let packets: [Packet]; let turnCount: Int }

  private let env = ProcessInfo.processInfo.environment
  private let lock = NSLock()
  private var generation = 0
  private var sent: [Double] = []
  private var levels: [(at: Double, level: Int)] = []
  private var ticks: [Double] = []
  private var grabs = 0
  private var checks = 0
  private var visible = 0
  private var readyMs = -1.0
  private var done = false
  private var sampler: DispatchSourceTimer?

  var enabled: Bool { env["BENCH_OUT"] != nil }
  private var out: String? { env["BENCH_OUT"].map { $0.hasPrefix("/") ? $0 : NSHomeDirectory() + "/Documents/" + $0 } }
  private var speed: Double { Double(env["BENCH_SPEED"] ?? "") ?? 1 }
  private var seconds: Double { Double(env["BENCH_SECONDS"] ?? "") ?? 60 }

  private static var timebase: mach_timebase_info_data_t = { var info = mach_timebase_info_data_t(); mach_timebase_info(&info); return info }()
  private func now() -> Double { Double(mach_absolute_time()) * Double(Self.timebase.numer) / Double(Self.timebase.denom) / 1e6 }

  private func sinceProcessStart() -> Double {
    var info = kinfo_proc()
    var size = MemoryLayout<kinfo_proc>.stride
    var name: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
    sysctl(&name, 4, &info, &size, nil, 0)
    let start = info.kp_proc.p_un.__p_starttime
    return Date().timeIntervalSince1970 * 1000 - (Double(start.tv_sec) * 1000 + Double(start.tv_usec) / 1000)
  }

  func play(json: Data, onPacket: @escaping (String) -> Void, onFinish: @escaping () -> Void) {
    guard let stream = try? JSONDecoder().decode(Stream.self, from: json) else { return }
    lock.lock()
    generation += 1
    let mine = generation
    sent = []
    levels = []
    ticks = []
    lock.unlock()
    let thread = Thread { [self] in
      let begin = now() + 100
      for packet in stream.packets {
        let due = begin + packet.t / speed
        if due - begin > seconds * 1000 { break }
        let wait = due - now()
        if wait > 0 { mach_wait_until(mach_absolute_time() + UInt64(wait * 1e6 * Double(Self.timebase.denom) / Double(Self.timebase.numer))) }
        lock.lock()
        let current = generation == mine
        if current { for _ in 0..<packet.turns { sent.append(now()) } }
        lock.unlock()
        if !current { return }
        onPacket(packet.hex)
      }
      Thread.sleep(forTimeInterval: 0.6)
      onFinish()
    }
    thread.qualityOfService = .userInteractive
    thread.start()
  }

  func stop() { lock.lock(); generation += 1; lock.unlock() }

  /// Looks for the two measuring squares, then samples them every 4 ms on the main thread, the only place UIKit allows it.
  func watch(_ view: @escaping () -> UIView?, onLocated: @escaping () -> Void) {
    DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = true }
    let timer = DispatchSource.makeTimerSource(flags: .strict, queue: .main)
    timer.schedule(deadline: .now(), repeating: .milliseconds(4), leeway: .nanoseconds(0))
    var spot: CGRect?
    var lastLevel = 0
    var lastTick = -1
    let giveUp = now() + 20_000
    let camera: Camera = env["BENCH_CAMERA"] == "window" ? windowCamera : viewCamera
    if env["BENCH_CAMERA"] != nil { bringForward() }
    timer.setEventHandler { [self] in
      if done { return timer.cancel() }
      guard let view = view() else { return }
      let at = now()
      guard let spot else {
        guard let whole = camera(view, nil), let box = whole.magenta() else {
          if at > giveUp { fputs("measuring squares not found\n", stderr); keep(view); keepWindow(); exit(3) }
          return
        }
        readyMs = sinceProcessStart()
        keep(view)
        let width = CGFloat(box.maxX - box.minX + 1)
        spot = CGRect(x: (CGFloat(box.minX) + width / 4 - 2).rounded(), y: (CGFloat(box.minY + box.maxY) / 2).rounded(), width: (width / 2 + 4).rounded(), height: 2)
        if env["BENCH_CALIBRATE"] != nil { timer.cancel(); return calibrate(view) }
        return onLocated()
      }
      guard let pixels = camera(view, spot) else { return }
      let level = Int((Double(pixels.green(2, 1)) / 85).rounded())
      let tick = pixels.green(pixels.width - 3, 1) > 127 ? 1 : 0
      lock.lock()
      grabs += 1
      if grabs % 250 == 1 { checks += 1; if onScreen() { visible += 1 } }
      if level != lastLevel { levels.append((at, level)); lastLevel = level }
      if tick != lastTick { ticks.append(at); lastTick = tick }
      lock.unlock()
    }
    timer.resume()
    sampler = timer
  }

  /// Shows the window on whichever desktop is in front, at the front, without taking the keyboard.
  private func bringForward() {
    guard let app = (NSClassFromString("NSApplication") as? NSObject.Type)?.value(forKey: "sharedApplication") as? NSObject, let windows = app.value(forKey: "windows") as? [NSObject] else { return }
    for window in windows {
      window.setValue(1 | 1 << 8, forKey: "collectionBehavior")
      window.perform(NSSelectorFromString("orderFrontRegardless"))
    }
  }

  private func onScreen() -> Bool {
    guard ProcessInfo.processInfo.isMacCatalystApp else { return UIApplication.shared.applicationState == .active }
    let rows = list?(1, 0)?.takeRetainedValue() as? [[String: Any]] ?? []
    return rows.contains { $0["kCGWindowOwnerPID"] as? Int32 == getpid() && $0["kCGWindowLayer"] as? Int == 0 }
  }

  func save(page: String) {
    done = true
    lock.lock()
    var usage = rusage()
    getrusage(RUSAGE_SELF, &usage)
    let cpu = Double(usage.ru_utime.tv_sec + usage.ru_stime.tv_sec) + Double(usage.ru_utime.tv_usec + usage.ru_stime.tv_usec) / 1e6
    let result: [String: Any] = [
      "readyMs": readyMs, "speed": speed, "sent": sent, "grabs": grabs, "visibleShare": checks == 0 ? 0 : Double(visible) / Double(checks), "cpuSeconds": cpu,
      "levels": levels.map { [$0.at, Double($0.level)] }, "ticks": ticks,
      "page": (try? JSONSerialization.jsonObject(with: Data(page.utf8))) ?? page
    ]
    lock.unlock()
    if let out, let data = try? JSONSerialization.data(withJSONObject: result) { try? data.write(to: URL(fileURLWithPath: out)) }
  }

  private typealias Camera = (UIView, CGRect?) -> Pixels?
  private typealias Grab = @convention(c) (CGRect, UInt32, UInt32, UInt32) -> Unmanaged<CGImage>?
  private typealias List = @convention(c) (UInt32, UInt32) -> Unmanaged<CFArray>?
  private lazy var grab = dlsym(dlopen(nil, RTLD_NOW), "CGWindowListCreateImage").map { unsafeBitCast($0, to: Grab.self) }
  private lazy var list = dlsym(dlopen(nil, RTLD_NOW), "CGWindowListCopyWindowInfo").map { unsafeBitCast($0, to: List.self) }
  private var window: (number: UInt32, bounds: CGRect)?

  private func viewCamera(_ view: UIView, _ area: CGRect?) -> Pixels? {
    let area = area ?? view.bounds
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    format.preferredRange = .standard
    let image = UIGraphicsImageRenderer(size: area.size, format: format).image { _ in
      view.drawHierarchy(in: view.bounds.offsetBy(dx: -area.minX, dy: -area.minY), afterScreenUpdates: false)
    }
    return image.cgImage.flatMap(Pixels.init)
  }

  /// Areas are in window points here, one pixel each.
  private func windowCamera(_ view: UIView, _ area: CGRect?) -> Pixels? {
    if window == nil {
      let rows = list?(1, 0)?.takeRetainedValue() as? [[String: Any]] ?? []
      window = rows.compactMap { row -> (UInt32, CGRect)? in
        guard row["kCGWindowOwnerPID"] as? Int32 == getpid(), row["kCGWindowLayer"] as? Int == 0, let number = row["kCGWindowNumber"] as? UInt32,
              let b = row["kCGWindowBounds"] as? [String: CGFloat], let x = b["X"], let y = b["Y"], let w = b["Width"], let h = b["Height"], w > 100 else { return nil }
        return (number, CGRect(x: x, y: y, width: w, height: h))
      }.first
    }
    guard let window, let grab else { return nil }
    let rect = area.map { $0.offsetBy(dx: window.bounds.minX, dy: window.bounds.minY) } ?? window.bounds
    return grab(rect, 8, window.number, 1 | 16)?.takeRetainedValue().pixels
  }

  /// Flips a plain square 120 times and asks both cameras, in turn, when they first see it.
  private func calibrate(_ view: UIView) {
    let square = UIView(frame: CGRect(x: 40, y: 100, width: 60, height: 60))
    square.backgroundColor = .magenta
    view.addSubview(square)
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [self] in
      var spots = [CGRect(x: 68, y: 128, width: 4, height: 2)]
      var cameras: [Camera] = [viewCamera]
      if ProcessInfo.processInfo.isMacCatalystApp {
        window = nil
        guard let box = windowCamera(view, nil)?.magenta() else { fputs("calibration square not found\n", stderr); exit(4) }
        spots.append(CGRect(x: CGFloat(box.minX + box.maxX) / 2, y: CGFloat(box.minY) + 10, width: 4, height: 2))
        cameras.append(windowCamera)
      }
      var lags: [[Double]] = [[], []]
      var flips = 0
      func flip() {
        guard flips < 120 else {
          for (name, values) in zip(["view", "window"], lags) where !values.isEmpty { fputs("\(name) camera: median \(values.sorted()[values.count / 2]) ms, \(values.count) flips\n", stderr) }
          exit(0)
        }
        let which = flips % cameras.count
        let white = (flips / cameras.count) % 2 == 0
        flips += 1
        let start = now()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        square.backgroundColor = white ? .white : .black
        CATransaction.commit()
        func look() {
          let at = now()
          if let pixels = cameras[which](view, spots[which]), (pixels.green(2, 1) > 127) == white {
            lags[which].append(at - start)
            DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(Int.random(in: 60...90)), execute: flip)
          } else if at - start > 1000 { fputs("camera \(which) never saw flip \(flips)\n", stderr); exit(5) } else {
            DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(1), execute: look)
          }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(1), execute: look)
      }
      square.backgroundColor = .black
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.3, execute: flip)
    }
  }

  private func keepWindow() {
    guard let window, let image = grab?(window.bounds, 8, window.number, 1 | 16)?.takeRetainedValue() else { fputs("no window image, \(String(describing: window))\n", stderr); return }
    fputs("window \(window) image \(image.width)x\(image.height) \(image.bitsPerPixel) bits\n", stderr)
    if let out { try? UIImage(cgImage: image).pngData()?.write(to: URL(fileURLWithPath: out + ".window.png")) }
  }

  private func keep(_ view: UIView) {
    guard let out else { return }
    let image = UIGraphicsImageRenderer(size: view.bounds.size).image { _ in view.drawHierarchy(in: view.bounds, afterScreenUpdates: false) }
    try? image.pngData()?.write(to: URL(fileURLWithPath: out + ".png"))
  }

  fileprivate struct Pixels {
    let data: CFData, stride: Int, width: Int, height: Int
    init?(_ image: CGImage) {
      guard image.bitsPerPixel == 32, let data = image.dataProvider?.data else { return nil }
      self.data = data; stride = image.bytesPerRow; width = image.width; height = image.height
    }
    func green(_ x: Int, _ y: Int) -> Int { Int(CFDataGetBytePtr(data)[min(y, height - 1) * stride + min(x, width - 1) * 4 + 1]) }
    func magenta() -> (minX: Int, maxX: Int, minY: Int, maxY: Int)? {
      let bytes = CFDataGetBytePtr(data)!
      var box = (minX: Int.max, maxX: 0, minY: Int.max, maxY: 0), hits = 0
      for y in Swift.stride(from: 0, to: height, by: 2) { for x in Swift.stride(from: 0, to: width, by: 2) {
        let p = bytes + y * stride + x * 4
        if p[0] > 200, p[1] < 90, p[2] > 200 { hits += 1; box = (min(box.minX, x), max(box.maxX, x), min(box.minY, y), max(box.maxY, y)) }
      } }
      return hits > 40 ? box : nil
    }
  }
}

private extension CGImage {
  var pixels: CubeBench.Pixels? { CubeBench.Pixels(self) }
}
