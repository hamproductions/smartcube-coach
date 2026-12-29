import { $ } from 'bun'
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs'

const platform = process.argv[2]
const build = process.env.BUILD_NUMBER ?? '1'
const version = `1.0.${build}`
process.chdir(import.meta.dirname)

const edit = async (path: string, changes: Array<[RegExp, string]>) => {
  let text = await Bun.file(path).text()
  for (const [from, to] of changes) {
    if (!from.test(text)) throw new Error(`${path}: ${from} not found`)
    text = text.replace(from, to)
  }
  writeFileSync(path, text)
}

rmSync(platform, { recursive: true, force: true })
// Bun copies this folder once and never again, so a changed plugin would be missing from a build on the same computer.
rmSync('node_modules/cube-coach-updates', { recursive: true, force: true })
cpSync('updates', 'node_modules/cube-coach-updates', { recursive: true })
if (platform === 'ios') await $`bunx cap add ios --packagemanager CocoaPods`
else await $`bunx cap add android`

if (platform === 'android') {
  const res = 'android/app/src/main/res'
  await edit('android/app/build.gradle', [[/versionCode 1/, `versionCode ${build}`], [/versionName "1\.0"/, `versionName "${version}"`]])
  await edit('android/app/src/main/AndroidManifest.xml', [[/(\s*)(<uses-permission android:name="android\.permission\.INTERNET" \/>)/, '$1$2$1<uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />'],
    [/(\s*)<\/intent-filter>/, '$1</intent-filter>$1<intent-filter>$1    <action android:name="android.intent.action.VIEW" />$1    <category android:name="android.intent.category.DEFAULT" />$1    <category android:name="android.intent.category.BROWSABLE" />$1    <data android:scheme="smartcube-coach" android:host="auth" />$1</intent-filter>']])
  await edit(`${res}/values/ic_launcher_background.xml`, [[/#FFFFFF/i, '#101114']])
  for (const folder of readdirSync(res).filter((name) => /^mipmap-\w+dpi$/.test(name))) rmSync(`${res}/${folder}`, { recursive: true })
  for (const folder of readdirSync(res).filter((name) => /^drawable-(land|port)-/.test(name))) rmSync(`${res}/${folder}`, { recursive: true })
  await $`mkdir -p ${res}/mipmap-xxxhdpi`
  await $`cp art/android-foreground.png ${res}/mipmap-xxxhdpi/ic_launcher_foreground.png`
  await $`cp art/android-icon.png ${res}/mipmap-xxxhdpi/ic_launcher.png`
  await $`cp art/android-icon.png ${res}/mipmap-xxxhdpi/ic_launcher_round.png`
  await $`cp art/splash.png ${res}/drawable/splash.png`
}

if (platform === 'ios') {
  const assets = 'ios/App/App/Assets.xcassets'
  await edit('ios/App/App/Info.plist', [[/<dict>/, '<dict>\n\t<key>NSBluetoothAlwaysUsageDescription</key>\n\t<string>Connects to your smart cube.</string>\n\t<key>CFBundleURLTypes</key>\n\t<array><dict><key>CFBundleURLName</key><string>net.hamsan.cubecoach</string><key>CFBundleURLSchemes</key><array><string>smartcube-coach</string></array></dict></array>']])
  await edit('ios/App/App.xcodeproj/project.pbxproj', [[/CURRENT_PROJECT_VERSION = 1;/g, `CURRENT_PROJECT_VERSION = ${build};`], [/MARKETING_VERSION = 1\.0;/g, `MARKETING_VERSION = ${version};`]])
  await $`cp art/ios-icon.png ${`${assets}/AppIcon.appiconset/AppIcon-512@2x.png`}`
  for (const name of readdirSync(`${assets}/Splash.imageset`).filter((file) => file.endsWith('.png'))) await $`cp art/splash.png ${`${assets}/Splash.imageset/${name}`}`
}

if (!existsSync(platform)) throw new Error(`no ${platform} project`)
console.log(`${platform} ${version} ready`)
