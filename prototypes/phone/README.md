# Phone app prototypes

The smallest apps that answer one question: how fast does a turn of the cube reach the screen, and at what cost. Results and the recommendation are in `docs/research/phone-app-2026-12-26.md`. This is test code, not the start of the product.

| Folder | What |
|---|---|
| `shared/` | The recorded GAN i4 packets as one 72 s stream (`makeStream.ts`), the decoder, the measuring squares added to the app's own `CubeRenderer` (`instrument.ts`) and the measuring code used by both apps (`native/CubeBench.swift`) |
| `shell/` | Web app in a native shell (Capacitor). Page `minimal` is cube, scramble and clock. Page `real` is the whole existing app, unchanged, with the phone's Bluetooth behind `navigator.bluetooth` |
| `expo/` | Expo / React Native. Same decoder and cube scene, drawn with the GPU through `react-native-webgpu` |

The packets come from a library capture of a GAN i4. The last turn of each round is replaced by D, because the recorded turns end on a solved cube and the app would stop its clock.

## How a turn is timed

The app plays the packets with their recorded timing. A small square in the scene shows how many turns have been drawn as a grey level. The app photographs that square every 4 ms, in one of two ways: `view` (UIKit's `drawHierarchy`) sees web content and is used for the shell, `window` (the app's own window) sees native GPU layers and is used for Expo. `BENCH_CALIBRATE=1` compares the two on a plain blinking square. The `window` camera has not produced a valid run. The time from handing over the packet to the first photo with the new grey level is the number. A second square flips on every frame and gives the frame times.

## Run

```
bun prototypes/phone/shared/makeStream.ts
~/.awesome-agent/meta/heavy prototypes/phone/guard.sh prototypes/phone/shell/build-all.sh
~/.awesome-agent/meta/heavy prototypes/phone/guard.sh prototypes/phone/expo/build-mac.sh
python3 prototypes/phone/measure.py prototypes/phone/shell/apps/minimal.app shell-minimal 1 40
```

`suite.sh` runs everything: calibration, 30 s at normal speed, the whole stream at double speed and five cold starts for each build. It skips finished results. The test windows come to the front, so `when-idle.sh` starts each part only after 2 minutes without keyboard or mouse. `chrome.sh <page> <label> [speed] [seconds]` times a page in headless Chrome and needs no window.

`guard.sh` refuses a build below 10 GB of free disk or above 4 GB of swap in use. The builds are the iPhone code compiled for the Mac (Mac Catalyst), signed locally. No Apple account and no EAS.

## Measure on a real iPad or iPhone

```
prototypes/phone/shell/build-ipad-bench.sh <team id>
prototypes/phone/expo/build-ipad.sh <team id>
prototypes/phone/ipad-suite.sh <device id> shell/apps/ipad-minimal.app:shell-minimal expo/apps/ipad-native.app:expo
```

Both kinds of app use the `view` camera there; it sees web pages and native GPU layers. All bench builds share one app id, because a free account allows three apps on a device. Uninstall the bench between the shell and Expo (`ipad-suite.sh` does): iPadOS restores the window setup of the previous app, and Expo then stays black.

## Test on an iPhone or iPad with a real cube

`shell/build-iphone.sh <team id>` builds and signs the whole app with the phone's Bluetooth (page `phone`: no measuring squares, turns drawn at once, so an M turn shows as two turns). If `node_modules` or `ios/App/Pods` were cleaned away, run `bun install` here and in `shell/` first. Then, with the device on a cable and unlocked:

```
xcrun devicectl list devices
xcrun devicectl device install app --device <device id> prototypes/phone/shell/build/Build/Products/Release-iphoneos/App.app
```

The device needs Developer Mode (Settings, Privacy & Security) and trust for the account (Settings, General, VPN & Device Management). In the app press Connect cube, allow Bluetooth, and turn a side.

Look for: connects without asking for an address, turns follow the hand, time from tapping the icon to a usable screen. With a free account the app runs for 7 days. It keeps its own empty history and does not touch the website's.

## Test on an Android phone

`shell/build-android.sh` builds the same page as an APK on Colab and signs it here with the local debug key, never with Gradle on this Mac. Result: `shell/apps/cube-coach-test.apk`. Install it with `adb install -r`, or send the file to the phone and open it. It needs no account and does not expire.

Android's web view has no Web Bluetooth, so the app uses the same Bluetooth replacement as on the iPhone. Chrome on Android has Web Bluetooth, so the website works there without any app.
