// The same cases as in UpdateStateTest.java: swiftc ios/Sources/UpdatesPlugin/UpdateState.swift ios/Tests/state/main.swift -o test && ./test
var there: Set<String> = []
var state = UpdateState()
var checked = 0

func start(_ build: String = "1") -> String { state.start(build: build) { there.contains($0) } }

func expect<T: Equatable>(_ value: T, _ wanted: T, line: Int = #line) {
    checked += 1
    guard value == wanted else { fatalError("line \(line): \(value) is not \(wanted)") }
}

func run(_ version: String) {
    expect(state.offer(version), true)
    expect(start(), version)
    state.works()
}

func test(_ name: String, _ body: () -> Void) {
    there = ["a", "b", "c"]
    state = UpdateState()
    expect(start(), "")
    state.works()
    body()
    print("ok  \(name)")
}

test("a new version is used from the next start on") {
    _ = state.offer("a")
    expect(state.current, "")
    expect(start(), "a")
    state.works()
    expect(start(), "a")
}

test("a version that never works is left after two starts and not taken again") {
    run("a")
    _ = state.offer("b")
    expect(start(), "b")
    expect(start(), "b")
    expect(start(), "a")
    expect(state.offer("b"), false)
    state.works()
    expect(start(), "a")
}

test("when the watch runs out the last good one comes at once") {
    run("a")
    _ = state.offer("b")
    _ = start()
    state.fails()
    expect(start(), "a")
    expect(state.failed, ["b"])
}

test("without a good one the installed pages come") {
    _ = state.offer("a")
    _ = start()
    state.fails()
    expect(start(), "")
    state.fails()
    expect(start(), "")
    expect(state.failed, ["a"])
}

test("a good version that stops working is left too") {
    run("a")
    run("b")
    expect([start(), start(), start(), start(), start()], ["b", "b", "a", "a", ""])
}

test("the repair is taken although the broken one never worked") {
    run("a")
    _ = state.offer("b")
    _ = start()
    expect(state.offer("c"), true)
    expect(start(), "c")
    expect(state.previous, "a")
}

test("a folder that is gone is not started and not called broken") {
    run("a")
    run("b")
    there.remove("b")
    expect(start(), "a")
    expect(state.failed, [])
    there.remove("a")
    expect(start(), "")
    _ = state.offer("c")
    there.remove("c")
    expect(start(), "")
}

test("a newly installed app starts with its own pages") {
    run("a")
    _ = state.offer("b")
    _ = start()
    state.fails()
    expect(start("2"), "")
    expect(state.failed, [])
    expect(state.kept.contains("a"), false)
}

test("the running version is not offered again and takes back an older offer") {
    run("a")
    _ = state.offer("b")
    expect(state.offer("a"), false)
    expect(start(), "a")
}

print("\(checked) checks")
