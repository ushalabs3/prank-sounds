import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Official Google AdMob test ad unit IDs
export const GOOGLE_TEST_AD_UNITS = {
  android: {
    banner: 'ca-app-pub-3940256099942544/9214589741',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
  ios: {
    banner: 'ca-app-pub-3940256099942544/2435281174',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
  },
} as const;

export const GOOGLE_TEST_APP_IDS = {
  android: 'ca-app-pub-3940256099942544~3347511713',
  ios: 'ca-app-pub-3940256099942544~1458002511',
} as const;

export interface AdConfigSnapshot {
  adsDisabled: boolean;
  releaseChannel: string;
  bannerUnitId: string;
  interstitialUnitId: string;
  rewardedUnitId: string;
}

export function isGoogleTestUnitId(unitId: string): boolean {
  return unitId.startsWith('ca-app-pub-3940256099942544/');
}

export function validateReleaseAdConfig(config: AdConfigSnapshot): {
  valid: boolean;
  reason?: string;
} {
  if (config.adsDisabled) {
    return { valid: true };
  }
  if (config.releaseChannel === 'production') {
    const units = [config.bannerUnitId, config.interstitialUnitId, config.rewardedUnitId];
    if (units.some(isGoogleTestUnitId)) {
      return {
        valid: false,
        reason:
          'Production monetized build cannot use Google test AdMob unit IDs. Supply production IDs via EXPO_PUBLIC_ADMOB_* or set EXPO_PUBLIC_ADS_DISABLED=true.',
      };
    }
  }
  return { valid: true };
}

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
