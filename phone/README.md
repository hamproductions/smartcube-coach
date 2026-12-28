# Phone app

The website's own pages in a native app for Android, iPhone and iPad (Capacitor), with the phone's Bluetooth behind `navigator.bluetooth`. `src/` here holds only that bridge. Everything else is `../src`.

GitHub builds both files on every push to `main` (`.github/workflows/apps.yml`) and puts them on the release `app`. The Android file goes out as soon as it is built and is then started in an emulator. The iPhone file follows when GitHub has a Mac free; when it gives up after 15 minutes, `gh run rerun <run> --failed` tries again. The Install buttons on the website point there. The Android file is signed with the key in the repository secrets `ANDROID_KEYSTORE` and `ANDROID_KEYSTORE_PASSWORD`; an update installs only over a build with the same key. The iPhone file is unsigned, because signing would publish device numbers and an account name. SideStore signs it on the phone.

```
bun install                 # here and in the repository root
bun run android             # writes android/
bun run ios                 # writes ios/, needs Node 24 and CocoaPods
```

When GitHub has no Mac free, build the iPhone file on a Mac with Xcode, from the published commit and with the run number of its `apps.yml` run, so that both files carry the same version:

```
BUILD_NUMBER=<run number> bun run ios
xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath <folder> CODE_SIGNING_ALLOWED=NO
mkdir Payload && cp -R <folder>/Build/Products/Release-iphoneos/App.app Payload/
zip -qry cube-coach.ipa Payload
gh release upload app cube-coach.ipa --clobber
```

Before the upload, cancel waiting runs and compare `Payload/App.app/public` with `assets/public` in the released Android file: they must be identical.

Without GitHub, `build-here.sh <build number> <published cube-coach.apk> <out folder>` makes the website and both files on a Mac and publishes nothing. It uses no Gradle: `repack-android.py` puts the new web part into the published Android file, raises its version and signs it with the release key in `~/.android`. That is only right while nothing on the native side of `phone/` has changed since the published file.

`ios/` and `android/` are written new each time by `prepare.ts` and are not in git. `install-ios.sh <team id> <device id>` signs a build for one connected device and installs it, which needs no SideStore. It keeps the app id of the first test app, so solves made there stay.

## Signing in

`src/host.ts` gives the app what it needs for the owner's account: the phone's browser, the address the app was opened with, and requests past the web view. The rest is `../src/personal/phoneAccount.ts`. `prepare.ts` registers the address `smartcube-coach://auth` on both systems. It has to stay the same as the one registered with the account service.
