# Privacy Policy — Prank Sounds (Draft)

**Effective Date:** `[OWNER: Insert Publication Date]`  
**Developer / Studio:** `[OWNER: Insert Studio Legal Name]`  
**Contact Email:** `[OWNER: support@yourdomain.com]`  
**Hosted URL:** `[OWNER: https://yourdomain.com/prank-sounds/privacy]` *(Not yet published)*

## 1. Overview

Prank Sounds is an offline-first soundboard application. Core sound playback, favorites, haircut mode, prank timer, and local clip sharing work entirely on your device without an account, login, or internet connection.

## 2. Information Stored Locally on Your Device

The app stores small preferences locally using Android/iOS app storage (`AsyncStorage`):
- In-app playback volume level
- Haptic feedback preference (off by default)
- Favorite sound IDs
- Bonus pack unlock state
- Analytics opt-out preference and ad cooldown timestamp

**How to delete local data:** Use **Settings → Reset Local Preferences** inside the app, or clear app storage / uninstall the app from your device settings.

## 3. Permissions

Prank Sounds does **not** request microphone (`RECORD_AUDIO`), broad external storage, contacts, location, camera, or push notification permissions. Sharing a sound clip uses the OS share sheet with a temporary local cache file.

## 4. Advertising & Consent (Google AdMob / UMP)

When online and permitted by your consent choices, the app displays ads via **Google AdMob** (`react-native-google-mobile-ads`) using non-personalized ad requests by default and Google's User Messaging Platform (UMP) where required.
- Google AdMob may collect device identifiers, IP address, and ad interaction diagnostics as described in [Google's Privacy Policy](https://policies.google.com/privacy).
- You can review or update ad consent choices in **Settings → Ad Privacy Choices** (when applicable in your region).

## 5. Coarse Analytics (Optional)

When enabled by the studio with Firebase config and permitted by your consent and opt-out settings, only coarse, non-identifying event counts (`sound_play`, `category_view`, `timer_used`, `favorite_added`, `share_completed`) may be recorded. No personal data, sound labels, file paths, or audio is collected. You may opt out at any time in **Settings → Disable coarse usage analytics**.

## 6. Children's Privacy

This app is intended for a general teen/adult novelty audience (`[OWNER: confirm target age group in Play Console]`) and is not directed to children under 13.
