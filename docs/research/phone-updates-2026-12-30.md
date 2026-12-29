# The phone app brings itself up to date

2026-12-30. How the pages inside the app are replaced, what was looked at first, and what renews the weekly signature.

## 1. What exists and why it was not taken

| | Size | Where it asks | Verdict |
|---|---|---|---|
| [capacitor-updater](https://github.com/Cap-go/capacitor-updater) 9.1.9 (MPL-2.0) | About 54,000 lines | Its maker's servers for updates, statistics and channels, unless each address is changed | Does what is needed, with much more code than the task, all of it in the part that can only be replaced by a new installation |
| Capacitor's own `WebView.setServerBasePath` and `persistServerBasePath` | Built in | Nowhere | Can switch folders, but knows no download, no checksum and no way back |
| Own plugin, `phone/updates/` | About 510 lines for both systems, 130 for the pages | Only the project's own website | Taken |

From capacitor-updater come the ideas, no code: a version has to report that it works, otherwise the last good one returns.

## 2. How it works

- **On the website:** `pages.yml` builds the phone pages as well. `phone/pack.ts` puts every file under its SHA-256 name in `/phone/`, with `latest.json` on top. Files named after their content cannot be mixed up by GitHub's cache of ten minutes. The version is named after the content of all files, so the same pages have the same name in the app and on the website.
- **Looking** (`phone/src/updates.ts`): at the start, when the app comes to the front, and when the network is back, at most every ten minutes. Files that did not change come from the running pages. Nothing is loaded during a solve or a drill.
- **Checking:** the native part writes a file only when its checksum is right, and reads all of them again before it offers the version. Half a download stays and is completed at the next look.
- **Switching** (`UpdateState.swift`, `UpdateState.java`): before the first page is loaded. The version before stays on the device.
- **A new start without closing the app:** when it was in the background for half an hour. Never with a solve or a drill open.
- **Way back:** the pages report that they work once the first page is drawn without an error and the database answers. If they do not within 20 seconds in the foreground, or were closed twice without it, the version before returns and the broken one is not taken again. Without a version before, the pages come that the app was installed with.
- **Backwards on the website** means backwards on the phone too, because it follows whatever version the website offers.
- **A new installation** starts with its own pages and forgets downloaded ones.
- **The database** is opened as it is when newer pages have upgraded it, so going back never locks the solves away.

`shell` in `latest.json` is the oldest native part the pages can run in. Raise it in `pack.ts` when pages need something new from the native part; older apps then keep what they have.

## 3. Tried

`phone/check-updates.ts` goes through the whole list with 3,978 made-up solves: no change, a new version, no network, half a download, closed in the middle of one, a version that does not start, one whose first page breaks, one that is closed twice, a repair, an older version, a new installation. After each step the solves, the steps, a setting and the known cube are compared with the start.

- **Android, in an emulator:** 13 of 13 steps on 30 December, before the step with the breaking first page was added and before the repairs of the second reading. The repaired version passed 5 steps, then its run was stopped. A version that does not start was replaced after 25 seconds.
- **iPhone's plugin, on a Mac:** 14 of 14 steps on 30 December in 105 seconds, the breaking first page included. `updates/ios/Tests/mac/` runs the real `UpdatesPlugin.swift` in a shell without a window, with the web view of macOS and a small stand-in for Capacitor. A version that does not start was replaced after 22 seconds. WebKit freezes a page without a window after a few seconds, so the shell sets `inactiveSchedulingPolicy` to `.none`.
- **Not tried:** a real phone, the iPhone simulator, and the dialogs for saving and printing.

## 4. What else only the native part can do

- **Saving a backup:** a download link does nothing in the web view of an app. `HandOverPlugin` opens the share sheet of iOS and the save dialog of Android. On Android Capacitor would copy the file into the saved state of the app, which ends an app above about one megabyte, so the plugin turns that off.
- **Printing a sheet:** `window.print` does nothing there either. The same plugin hands the page to the system.

## 5. The weekly signature on iPhone and iPad

Pages renew themselves, the signature of the app does not. An app signed with a free Apple account stops opening after seven days.

| | Free account, renewed on the device | Paid account with TestFlight |
|---|---|---|
| Price | 0 | [99 USD a year](https://developer.apple.com/programs/whats-included/) |
| Renewed by | [SideStore](https://docs.sidestore.io/docs/faq), in the background, while its VPN app is on and the device is in a Wi-Fi network | Apple. [A build lasts 90 days](https://testflight.apple.com/), new ones install by themselves when automatic updates are on. A scheduled run on GitHub can send one every two months |
| Needed once | A computer, a pairing file, the VPN app, the Apple account in SideStore | Membership, one invitation, one tap |
| Can go wrong | The pairing file [expires with iOS updates or at random times](https://docs.sidestore.io/docs/advanced/pairing-file) and then needs a computer. iOS decides when background work runs. No source was found that measured it on iOS 27 | A build older than 90 days stops opening |
| Limits | 3 apps on a device, 10 app ids a week | None that matter here |

**Recommendation: the paid account with TestFlight.** It is the only way that works without a computer and without anything to look after. Changing over means a new installation, because the app then belongs to another team: save a backup first, add it afterwards.

Until then the app has to be signed again every week from a Mac. That works over the home network when the device is paired.
