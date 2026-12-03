# QA & Verification Report — Prank Sounds

## Automated Checks (Executed & Passing)

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| Asset & Manifest Validation | `npm run validate:assets` | **PASS** | 72 MP3s (64 core free, 8 bonus) across 7 categories; 809.3 KB total; unique SHA-256 hashes; valid MP3 headers; static `require()` entries verified. |
| Unit Tests | `npm test` | **PASS** | 4 test files, 15 tests (`tests/catalog.test.ts`, `tests/preferences.test.ts`, `tests/timer.test.ts`, `tests/adFrequency.test.ts`). |
| TypeScript Strict Check | `npm run typecheck` | **PASS** | `tsc --noEmit` exited with 0 errors. |
| ESLint | `npm run lint` | **PASS** | `expo lint` exited with 0 errors, 0 warnings. |
| Expo Health Check | `npx expo-doctor` | **PASS (20/20)** | Passed 20/20 checks before native prebuild. (Subsequent run had 1 transient network timeout fetching Expo schema API.) |
| Android Native Prebuild | `npx expo prebuild --platform android --clean` | **PASS** | Verified `AndroidManifest.xml` removes `RECORD_AUDIO`, `POST_NOTIFICATIONS`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `READ_MEDIA_AUDIO`. |
| Android Debug APK Build | `android\gradlew.bat assembleDebug` | **PASS** | Built universal 4-ABI APK at `android/app/build/outputs/apk/debug/app-debug.apk` (269.16 MB; bundled audio is 809.3 KB). On Windows, `buildStagingDirectory` was shortened in `android/build.gradle` / `android/app/build.gradle` to avoid Windows 260-char MAX_PATH limits. |

## Manual / Device Acceptance Matrix

No physical Android device was attached (`adb devices` empty) and no interactive emulator session was launched during this automated build cycle, so the following interactive checks are **NOT RUN** on hardware and should be executed on a device/emulator using `app-debug.apk` (with Metro running via `npx expo start --dev-client`):

- [ ] **Airplane-mode cold launch:** Install `app-debug.apk` with network off; verify all 7 categories and 64 core sounds render and play audibly.
- [ ] **Audio listening & normalization check:** Listen to representative clips across all 7 categories; verify no clipping, popping, or painful frequencies.
- [ ] **Playback controls:** Verify single active clip at a time, instant replay on rapid taps, always-accessible Stop bar, Loop toggle, and in-app volume adjustment without altering system volume.
- [ ] **Haircut Mode:** Verify continuous clipper loop, explicit Start/Stop, and opt-in haptics (off by default, stops immediately on backgrounding).
- [ ] **Prank Timer:** Verify 3/5/10/15/30s and custom countdown, Cancel button, single fire in foreground, and automatic cancellation when app is backgrounded mid-timer.
- [ ] **Favorites & Search:** Verify search by name/category, empty states, and favorite persistence across process kill/restart.
- [ ] **OS Share Sheet:** Verify sharing a clip opens Android's native share chooser with a local `.mp3` cache file and requests no broad storage or mic permissions.
- [ ] **AdMob & UMP Consent:** Verify adaptive banner appears only in browsing areas (hidden during playback, timer, detail sheet, haircut mode, and sharing), interstitials respect cooldown/session rules, and rewarded unlock persists offline after earning.
