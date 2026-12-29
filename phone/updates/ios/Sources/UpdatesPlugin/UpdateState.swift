import Foundation

/// Which pages the app starts with. "" are the ones it was installed with. Knows nothing about the phone, so it is tested without one.
/// `UpdateState.java` is the same for Android, and both are checked with the same cases.
struct UpdateState: Codable, Equatable {
    static let tries = 2

    var build = ""
    var current = ""
    var previous = ""
    var next = ""
    /// Starts of `current` since it last said that it works.
    var starts = 0
    var failed: [String] = []

    var kept: Set<String> { [current, previous, next] }

    mutating func start(build installed: String, isThere: (String) -> Bool) -> String {
        if build != installed { self = UpdateState(build: installed) }
        while !current.isEmpty && (starts >= Self.tries || !isThere(current)) { goBack(isBroken: starts >= Self.tries) }
        if !next.isEmpty && isThere(next) {
            if starts == 0 { previous = current }
            current = next
            starts = 0
        }
        next = ""
        if !current.isEmpty { starts += 1 }
        return current
    }

    mutating func works() { starts = 0 }

    /// `current` did not start. The caller asks `start` for what comes instead.
    mutating func fails() { goBack(isBroken: true) }

    /// A version that is complete on this phone. False for one that is in use or did not start before.
    mutating func offer(_ version: String) -> Bool {
        let isNew = version != current && !failed.contains(version)
        next = isNew ? version : ""
        return isNew
    }

    private mutating func goBack(isBroken: Bool) {
        if isBroken && !current.isEmpty { failed.append(current) }
        current = previous
        previous = ""
        starts = 0
    }
}
