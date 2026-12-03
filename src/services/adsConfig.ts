import Constants from 'expo-constants';
import { Platform } from 'react-native';
import {
  type AdConfigSnapshot,
  GOOGLE_TEST_AD_UNITS,
  validateReleaseAdConfig,
} from '@/features/ads/adReleasePolicy';

export { GOOGLE_TEST_AD_UNITS, GOOGLE_TEST_APP_IDS, validateReleaseAdConfig } from '@/features/ads/adReleasePolicy';
export type { AdConfigSnapshot } from '@/features/ads/adReleasePolicy';

export function getAdConfig(): AdConfigSnapshot {
  const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
  const adsDisabled =
    process.env.EXPO_PUBLIC_ADS_DISABLED === 'true' || extra.adsDisabled === true;
  const releaseChannel =
    process.env.EXPO_PUBLIC_RELEASE_CHANNEL ||
    (typeof extra.releaseChannel === 'string' ? extra.releaseChannel : 'development');

  const isIos = Platform.OS === 'ios';
  const bannerUnitId = isIos
    ? process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID || GOOGLE_TEST_AD_UNITS.ios.banner
    : process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID || GOOGLE_TEST_AD_UNITS.android.banner;

  const interstitialUnitId = isIos
    ? process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL_ID || GOOGLE_TEST_AD_UNITS.ios.interstitial
    : process.env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL_ID ||
      GOOGLE_TEST_AD_UNITS.android.interstitial;

  const rewardedUnitId = isIos
    ? process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED_ID || GOOGLE_TEST_AD_UNITS.ios.rewarded
    : process.env.EXPO_PUBLIC_ADMOB_ANDROID_REWARDED_ID || GOOGLE_TEST_AD_UNITS.android.rewarded;

  const snapshot: AdConfigSnapshot = {
    adsDisabled,
    releaseChannel,
    bannerUnitId,
    interstitialUnitId,
    rewardedUnitId,
  };

  const check = validateReleaseAdConfig(snapshot);
  if (!check.valid) {
    throw new Error(check.reason);
  }

  return snapshot;
}
