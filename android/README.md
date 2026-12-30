# Cripcrop for Android

[Download the signed APK](https://cripcrop.vercel.app/Cripcrop.apk) or install the web game from [Cripcrop](https://cripcrop.vercel.app/). The APK includes all the game assets and opens offline on the first launch. It requires Android 8.0 or newer, an up-to-date Android System WebView with WebGL 2 and an OpenGL ES 3 device.

## Using the app

Open the downloaded file and follow the Android installer. The app starts fullscreen. Use the button beside Pause to show the system bars again. Android Back opens Pause, returns from a menu or backgrounds the app from Pause. The fullscreen preference is local to the app.

Your browser and APK saves are separate. Use **Pause → Settings → Export save** in the old copy, then **Import save** in the new copy. Import replaces progress after confirmation. Export before uninstalling or clearing app data. Choose any music file again in the new copy.

## How the package works

The activity serves local files from the APK at the WebView app-assets origin. It intercepts asset requests and rejects external navigation. The app requests vibration permission only. No server, internet permission, account or external storage permission is needed. Save export, import and music selection use Android's document picker. The service worker and the social sharing image stay in the web build.

## Building and signing

Use the Node version in the [project README](../README.md), Python 3.10+, a JDK with javac (tested with JDK 21) and the Android SDK. Install platform 35 and Build Tools 35.0.0, then set ANDROID_HOME. You can override BUILD_TOOLS_VERSION or supply individual paths with ANDROID_JAR, AAPT2, D8_JAR and APKSIGNER_JAR.

For a new app, prepare a private release keystore with alias `cripcrop` and the same store and key passwords. Store the password on one line in a separate private file. Keep both files outside the repository and back them up securely. Set CRIPCROP_KEYSTORE and CRIPCROP_PASSWORD_FILE to their absolute paths. For an update, reuse the original signing key and increase versionCode in AndroidManifest.xml. A different signer cannot update an existing installation in place.

From the repository root run

```sh
npm ci
npm run build
python3 android/build.py
python3 android/archive.py
```

The build script packages the current dist files, compiles the activity and signs the app. It verifies signatures, ZIP alignment and the contents of each game asset, then writes release/Cripcrop.apk and dist/Cripcrop.apk. Commit the public APK to publish the download. A regular Vercel build copies that release unchanged. Rebuild the APK whenever you publish new game code for Android.

The archive script compares the web and Android payloads, verifies the offline cache list and writes release/Cripcrop.zip. It prints both checksums. Update the version and APK checksum below before committing a release.

## Version 1.3.0

- Package ID `com.mahdiebene.cripcrop`, version code 5, min SDK 26, target SDK 35
- APK SHA-256 `2aaf0b10b2e7163f207b1d471106b4c0ea5ea2ceb81cd8420a1861f930c75d24`
- Signing certificate SHA-256 `ad408b765c5ea3e7265646516b5142ce209c86f426f84adfea6d47b0d6a48bc5`

See Android's guides to [loading local WebView content](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) and [verifying APK signatures](https://developer.android.com/tools/apksigner).
