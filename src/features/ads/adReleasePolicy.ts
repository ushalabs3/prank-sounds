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
