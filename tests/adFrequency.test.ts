import { describe, expect, it } from 'vitest';
import {
  canShowInterstitial,
  INTERSTITIAL_COOLDOWN_MS,
  MAX_INTERSTITIALS_PER_SESSION,
  MIN_COMPLETED_ACTIVITIES_FOR_INTERSTITIAL,
} from '@/features/ads/adFrequency';
import { GOOGLE_TEST_AD_UNITS, validateReleaseAdConfig } from '@/features/ads/adReleasePolicy';

const BASE_INPUT = {
  adsEnabled: true,
  consentReady: true,
  isFirstSession: false,
  completedActivities: MIN_COMPLETED_ACTIVITIES_FOR_INTERSTITIAL,
  sessionInterstitialCount: 0,
  lastInterstitialAtMs: 0,
  nowMs: 500_000,
  isPlaybackActive: false,
  isTimerActive: false,
  isSharing: false,
  isHaircutActive: false,
};

describe('ad frequency and release config', () => {
  it('allows interstitial only when all safety & frequency conditions pass', () => {
    expect(canShowInterstitial(BASE_INPUT)).toBe(true);
  });

  it('blocks interstitial on first session or active tasks', () => {
    expect(canShowInterstitial({ ...BASE_INPUT, isFirstSession: true })).toBe(false);
    expect(canShowInterstitial({ ...BASE_INPUT, isPlaybackActive: true })).toBe(false);
    expect(canShowInterstitial({ ...BASE_INPUT, isTimerActive: true })).toBe(false);
    expect(canShowInterstitial({ ...BASE_INPUT, isSharing: true })).toBe(false);
    expect(canShowInterstitial({ ...BASE_INPUT, isHaircutActive: true })).toBe(false);
    expect(canShowInterstitial({ ...BASE_INPUT, consentReady: false })).toBe(false);
    expect(canShowInterstitial({ ...BASE_INPUT, adsEnabled: false })).toBe(false);
  });

  it('enforces activity count, cooldown, and session cap', () => {
    expect(
      canShowInterstitial({
        ...BASE_INPUT,
        completedActivities: MIN_COMPLETED_ACTIVITIES_FOR_INTERSTITIAL - 1,
      }),
    ).toBe(false);

    expect(
      canShowInterstitial({
        ...BASE_INPUT,
        lastInterstitialAtMs: BASE_INPUT.nowMs - INTERSTITIAL_COOLDOWN_MS + 1000,
      }),
    ).toBe(false);

    expect(
      canShowInterstitial({
        ...BASE_INPUT,
        sessionInterstitialCount: MAX_INTERSTITIALS_PER_SESSION,
      }),
    ).toBe(false);
  });

  it('rejects test ad unit IDs in monetized production builds', () => {
    const badProd = validateReleaseAdConfig({
      adsDisabled: false,
      releaseChannel: 'production',
      bannerUnitId: GOOGLE_TEST_AD_UNITS.android.banner,
      interstitialUnitId: GOOGLE_TEST_AD_UNITS.android.interstitial,
      rewardedUnitId: GOOGLE_TEST_AD_UNITS.android.rewarded,
    });
    expect(badProd.valid).toBe(false);

    const adsDisabledProd = validateReleaseAdConfig({
      adsDisabled: true,
      releaseChannel: 'production',
      bannerUnitId: GOOGLE_TEST_AD_UNITS.android.banner,
      interstitialUnitId: GOOGLE_TEST_AD_UNITS.android.interstitial,
      rewardedUnitId: GOOGLE_TEST_AD_UNITS.android.rewarded,
    });
    expect(adsDisabledProd.valid).toBe(true);
  });
});
