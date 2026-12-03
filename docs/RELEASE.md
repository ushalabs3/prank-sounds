# Release & Handoff Guide — Prank Sounds

## 1. Package ID & Namespace Migration

Current temporary Android package / iOS bundle ID in `app.config.ts`:
- `com.weekendstudio.pranksounds.dev`

Before uploading to Google Play:
1. Set `EXPO_PUBLIC_ANDROID_PACKAGE=com.<yourstudio>.pranksounds` in your release environment / EAS profile.
2. Update `scheme` in `app.config.ts` if desired.
3. Re-run `npx expo prebuild --platform android --clean`.

## 2. Production AdMob & Release Configuration Check

The app enforces `validateReleaseAdConfig()` in `src/features/ads/adReleasePolicy.ts`:
- When `EXPO_PUBLIC_RELEASE_CHANNEL=production` and `EXPO_PUBLIC_ADS_DISABLED` is not `true`, the app **refuses** to run with Google test AdMob unit IDs (`ca-app-pub-3940256099942544/*`).
- Supply real AdMob App IDs (`ADMOB_ANDROID_APP_ID`, `ADMOB_IOS_APP_ID`) and Ad Unit IDs (`EXPO_PUBLIC_ADMOB_*`) in `.env` or EAS Secrets, **or** set `EXPO_PUBLIC_ADS_DISABLED=true` for an intentionally ads-disabled build.

### `app-ads.txt` Setup
1. Publish your developer website (e.g., `https://yourdomain.com`).
2. Add your developer website URL in Google Play Console → Store settings.
3. Host `https://yourdomain.com/app-ads.txt` containing your AdMob publisher line:
   `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`

## 3. Optional Firebase Analytics Setup

The app ships with a no-op-safe adapter (`src/services/analyticsService.ts`) and builds/runs without Firebase config files. To enable real Firebase Analytics later:
1. Install `@react-native-firebase/app` and `@react-native-firebase/analytics` compatible with Expo SDK 58.
2. Place `google-services.json` (Android) / `GoogleService-Info.plist` (iOS) in the project root (gitignored).
3. Wire `analytics().logEvent(name, params)` inside `analyticsService.ts` while keeping `setAnalyticsCollectionEnabled(false)` until consent + opt-out checks pass.
4. Rebuild native binaries (`npx expo prebuild --clean && npx expo run:android`).

## 4. Build Commands

- **Local Development Client:** `npx expo run:android`
- **Local Release AAB (Gradle):**
  ```bash
  npx expo prebuild --platform android --clean
  cd android && ./gradlew bundleRelease
  ```
- **EAS Build (requires owner Expo account):**
  - Preview APK: `eas build --platform android --profile preview`
  - Production AAB: `eas build --platform android --profile production`

## 5. Google Play Store Listing Draft

- **Title (<=30 chars):** `Prank Sounds: Horn & Haircut` (28 chars)
- **Short Description (<=80 chars):** `72 offline prank sounds: air horns, hair clipper, doorbells, timer & favorites.` (79 chars)
- **Full Description:**
  Play funny prank sound effects instantly—even in airplane mode. Prank Sounds includes 64+ built-in offline audio clips across Air Horns, Haircut/Clipper, Doorbell & Knock, Animals, Cartoon, Harmless Spooky, and Misc.

  Features:
  - Instant one-tap playback with always-accessible Stop control
  - Dedicated Haircut Mode with continuous clipper loop and optional vibration
  - Foreground Prank Timer (3s, 5s, 10s, 15s, 30s, or custom) with live countdown
  - Search, category filters, and persistent Favorites
  - In-app volume control independent of device volume
  - Share audio clips via your device's share sheet
- **Keywords:** `prank sounds, air horn, haircut clipper, soundboard, funny sounds, doorbell prank, offline soundboard`
- **Graphics:**
  - App icon: `assets/images/icon.png` (1024x1024)
  - Feature graphic: `assets/store/feature-graphic.png` (1024x500)
  - Screenshot plan (capture on physical device/emulator): (1) Sounds 2-column grid, (2) Sound Detail Sheet with Prank Timer, (3) Haircut Mode active, (4) Favorites tab, (5) Settings.

## 6. Play Console Pre-Submission Checklist (Owner Actions)

- [ ] Replace temporary package ID `com.weekendstudio.pranksounds.dev` with final studio namespace.
- [ ] Configure release keystore in Play App Signing / EAS.
- [ ] Replace AdMob test App ID & Unit IDs with production IDs (or set `EXPO_PUBLIC_ADS_DISABLED=true`).
- [ ] Host `docs/PRIVACY_POLICY.md` at a public HTTPS URL and link it in Play Console.
- [ ] Host `app-ads.txt` on developer domain and verify in AdMob.
- [ ] Complete **Ads declaration** (Yes, contains ads — unless `ADS_DISABLED=true`).
- [ ] Complete **Target audience & content rating** (Intended: Teen/General 13+; never misclassify to evade Families policy).
- [ ] Complete **Data safety form** (AdMob device/diagnostic data if ads enabled; no user account, no audio/mic/storage collection).
- [ ] Verify target API level meets current Google Play requirement at submission time (Expo SDK 58 / Android 36).
- [ ] Complete closed testing (if required for new personal Play Console accounts).
