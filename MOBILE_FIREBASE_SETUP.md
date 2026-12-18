# RDK Portal Mobile (React Native CLI) — Firebase Setup Guide

This app connects directly to your **existing** Firebase project (`rdk-software-portal`) — same Firestore database, same Google Sign-In + CEO approval workflow, and same `firestore.rules` as the web portal.

---

## 1. Register the Android App in Firebase Console
1. Open [Firebase Console](https://console.firebase.google.com/) → **`rdk-software-portal`**.
2. Click **Add app → Android** (robot icon).
3. Enter:
   - **Android package name:** `com.rdksoftware.portal`
   - **App nickname:** `RDK Portal Android`
   - **Debug signing certificate SHA-1:**
     ```
     5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
     ```
     *(Required for Google Sign-In! When you later create a release keystore, also add its SHA-1 in Firebase Project Settings → Your Android app → Add fingerprint.)*
4. Click **Register app**.

## 2. Download `google-services.json`
1. Download **`google-services.json`** from Firebase Console.
2. Copy it into:
   ```
   /home/rushiru/Desktop/rdk/rdk-mobile/android/app/google-services.json
   ```
   *(Already ignored in `.gitignore` so it won't be committed accidentally.)*

## 3. Set `GOOGLE_WEB_CLIENT_ID`
1. In Firebase Console → **Authentication → Sign-in method → Google**, expand **Web SDK configuration**.
2. Copy the **Web client ID** (ends with `.apps.googleusercontent.com`).
3. Open `src/config/firebase.ts` and paste it into `GOOGLE_WEB_CLIENT_ID`.

## 4. Run on Your Android Phone / Emulator
Connect an Android phone (USB debugging ON) or launch an emulator, then run:

```bash
cd /home/rushiru/Desktop/rdk/rdk-mobile
npm run android
```

### Build a Shareable APK (for your 4 team members)
```bash
cd /home/rushiru/Desktop/rdk/rdk-mobile/android
./gradlew assembleRelease
```
The APK will be saved at:
```
android/app/build/outputs/apk/release/app-release.apk
```
*(You can send it to your CEO, 2 Directors, and Accountant via WhatsApp to install. For Play Store publishing, generate a dedicated release keystore and add its SHA-1 in Firebase Console.)*
