# Prank Sounds — Air Horn & Haircut

Offline-first, ad-supported Android soundboard MVP built with React Native, Expo SDK 58, TypeScript (strict mode), Expo Router, and `expo-audio`.

## Features

- **72 bundled offline sounds** (64 core free + 8 optional bonus pack):
  - **Air Horns** (10), **Haircut / Clipper** (8), **Doorbell / Knock** (10), **Animals** (10), **Funny / Cartoon** (10), **Harmless Spooky** (8), **Misc** (8), plus **8 Bonus Pack** sounds.
- **Instant playback**: Single active clip at a time, instant replay on tap, always-accessible Stop bar, adjustable in-app volume (independent of system volume), loop toggle, and automatic stop on backgrounding or audio interruption.
- **Haircut Mode**: Dedicated continuous clipper loop with explicit Start/Stop and opt-in foreground-only haptics (off by default).
- **Prank Timer**: Selectable 3s, 5s, 10s, 15s, 30s presets or custom bounded duration (1–300s). Fires once while foregrounded; automatically cancels on background/exit.
- **Discovery, Favorites & Sharing**: Search by name/category, filter by category, persistent favorites in AsyncStorage, and native OS share sheet for local `.mp3` clips via `expo-sharing` (no broad storage or microphone permissions).
- **Consent-aware Monetization**: `react-native-google-mobile-ads` with Google UMP consent, adaptive banner in browsing-only areas (hidden during playback, timer, detail sheet, haircut mode, and sharing), conservative frequency-capped interstitials, optional rewarded unlock for the 8-sound bonus pack, and a no-op-safe analytics adapter.

## Local Setup & Commands

```bash
npm install
npm run validate:assets   # Verify 72 bundled MP3s, manifest, and SHA-256 uniqueness
npm run typecheck         # TypeScript strict check
npm run lint              # ESLint (eslint-config-expo)
npm test                  # Vitest unit tests (catalog, preferences, timer, ad frequency)
npx expo-doctor           # Expo SDK & dependency health check
```

### Android Native Development Build

`react-native-google-mobile-ads` requires a native development build (`expo-dev-client`), not Expo Go.

```bash
cp .env.example .env
npx expo prebuild --platform android
npx expo run:android
```

See [docs/RELEASE.md](docs/RELEASE.md), [docs/QA.md](docs/QA.md), [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md), [docs/ASSETS.md](docs/ASSETS.md), and [docs/THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md).
