import { Platform } from 'react-native';
import { getAdConfig } from './adsConfig';

export interface AdsState {
  sdkAvailable: boolean;
  adsDisabled: boolean;
  consentReady: boolean;
  canRequestAds: boolean;
  privacyOptionsRequired: boolean;
  bannerUnitId: string;
  interstitialLoaded: boolean;
  rewardedLoaded: boolean;
}

type AdsListener = (state: AdsState) => void;

class AdsService {
  private state: AdsState = {
    sdkAvailable: false,
    adsDisabled: false,
    consentReady: false,
    canRequestAds: false,
    privacyOptionsRequired: false,
    bannerUnitId: '',
    interstitialLoaded: false,
    rewardedLoaded: false,
  };

  private initialized = false;
  private listeners = new Set<AdsListener>();
  private interstitialAd: {
    loaded: boolean;
    load: () => void;
    show: () => Promise<void>;
    addAdEventListener: (event: string, cb: (payload?: unknown) => void) => () => void;
  } | null = null;
  private rewardedAd: {
    loaded: boolean;
    load: () => void;
    show: () => Promise<void>;
    addAdEventListener: (event: string, cb: (payload?: unknown) => void) => () => void;
  } | null = null;
  private isShowingFullscreen = false;
  private pendingRewardCallback: ((earned: boolean) => void) | null = null;
  private rewardEarnedInCurrentShow = false;

  subscribe(listener: AdsListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): AdsState {
    return this.state;
  }

  private update(patch: Partial<AdsState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((cb) => cb(this.state));
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    let config;
    try {
      config = getAdConfig();
    } catch {
      this.update({ adsDisabled: true, consentReady: true, canRequestAds: false });
      return;
    }

    if (config.adsDisabled || Platform.OS === 'web') {
      this.update({
        adsDisabled: config.adsDisabled,
        consentReady: true,
        canRequestAds: false,
        bannerUnitId: config.bannerUnitId,
      });
      return;
    }

    try {
      const mobileAdsModule = await import('react-native-google-mobile-ads');
      const mobileAds = mobileAdsModule.default;
      const {
        AdsConsent,
        AdsConsentPrivacyOptionsRequirementStatus,
        AdEventType,
        InterstitialAd,
        RewardedAd,
        RewardedAdEventType,
        MaxAdContentRating,
      } = mobileAdsModule;

      let canRequestAds = false;
      let privacyOptionsRequired = false;

      try {
        const consentInfo = await AdsConsent.requestInfoUpdate();
        if (consentInfo.isConsentFormAvailable) {
          const updated = await AdsConsent.loadAndShowConsentFormIfRequired();
          canRequestAds = updated.canRequestAds;
          privacyOptionsRequired =
            updated.privacyOptionsRequirementStatus ===
            AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
        } else {
          canRequestAds = consentInfo.canRequestAds;
          privacyOptionsRequired =
            consentInfo.privacyOptionsRequirementStatus ===
            AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
        }
      } catch {
        // Offline or UMP unavailable: do not block core app, skip ad requests
        canRequestAds = false;
      }

      if (!canRequestAds) {
        this.update({
          sdkAvailable: true,
          adsDisabled: false,
          consentReady: true,
          canRequestAds: false,
          privacyOptionsRequired,
          bannerUnitId: config.bannerUnitId,
        });
        return;
      }

      await mobileAds().setRequestConfiguration({
        maxAdContentRating: MaxAdContentRating.PG,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });
      await mobileAds().initialize();

      const nonPersonalizedOnly = true;

      // Setup Interstitial
      const interstitial = InterstitialAd.createForAdRequest(config.interstitialUnitId, {
        requestNonPersonalizedAdsOnly: nonPersonalizedOnly,
      });
      interstitial.addAdEventListener(AdEventType.LOADED, () => {
        this.update({ interstitialLoaded: true });
      });
      interstitial.addAdEventListener(AdEventType.CLOSED, () => {
        this.isShowingFullscreen = false;
        this.update({ interstitialLoaded: false });
        interstitial.load();
      });
      interstitial.addAdEventListener(AdEventType.ERROR, () => {
        this.isShowingFullscreen = false;
        this.update({ interstitialLoaded: false });
      });
      this.interstitialAd = interstitial as unknown as typeof this.interstitialAd;
      interstitial.load();

      // Setup Rewarded
      const rewarded = RewardedAd.createForAdRequest(config.rewardedUnitId, {
        requestNonPersonalizedAdsOnly: nonPersonalizedOnly,
      });
      rewarded.addAdEventListener(RewardedAdEventType.LOADED, () => {
        this.update({ rewardedLoaded: true });
      });
      rewarded.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        this.rewardEarnedInCurrentShow = true;
      });
      rewarded.addAdEventListener(AdEventType.CLOSED, () => {
        this.isShowingFullscreen = false;
        const earned = this.rewardEarnedInCurrentShow;
        this.rewardEarnedInCurrentShow = false;
        const cb = this.pendingRewardCallback;
        this.pendingRewardCallback = null;
        this.update({ rewardedLoaded: false });
        rewarded.load();
        cb?.(earned);
      });
      rewarded.addAdEventListener(AdEventType.ERROR, () => {
        this.isShowingFullscreen = false;
        const cb = this.pendingRewardCallback;
        this.pendingRewardCallback = null;
        this.update({ rewardedLoaded: false });
        cb?.(false);
      });
      this.rewardedAd = rewarded as unknown as typeof this.rewardedAd;
      rewarded.load();

      this.update({
        sdkAvailable: true,
        adsDisabled: false,
        consentReady: true,
        canRequestAds: true,
        privacyOptionsRequired,
        bannerUnitId: config.bannerUnitId,
      });
    } catch {
      // Native module unavailable (e.g. Expo Go or web)
      this.update({
        sdkAvailable: false,
        consentReady: true,
        canRequestAds: false,
        bannerUnitId: config.bannerUnitId,
      });
    }
  }

  async showInterstitialIfReady(): Promise<boolean> {
    if (
      !this.state.canRequestAds ||
      !this.interstitialAd ||
      !this.state.interstitialLoaded ||
      this.isShowingFullscreen
    ) {
      return false;
    }
    try {
      this.isShowingFullscreen = true;
      await this.interstitialAd.show();
      return true;
    } catch {
      this.isShowingFullscreen = false;
      return false;
    }
  }

  async showRewardedForBonusPack(): Promise<{ shown: boolean; earned: boolean }> {
    if (
      !this.state.canRequestAds ||
      !this.rewardedAd ||
      !this.state.rewardedLoaded ||
      this.isShowingFullscreen
    ) {
      return { shown: false, earned: false };
    }

    return new Promise((resolve) => {
      this.isShowingFullscreen = true;
      this.rewardEarnedInCurrentShow = false;
      this.pendingRewardCallback = (earned) => {
        resolve({ shown: true, earned });
      };

      this.rewardedAd!.show().catch(() => {
        this.isShowingFullscreen = false;
        this.pendingRewardCallback = null;
        resolve({ shown: false, earned: false });
      });
    });
  }

  async openPrivacyOptions(): Promise<boolean> {
    if (!this.state.sdkAvailable) return false;
    try {
      const { AdsConsent } = await import('react-native-google-mobile-ads');
      const updated = await AdsConsent.showPrivacyOptionsForm();
      this.update({ canRequestAds: updated.canRequestAds });
      return true;
    } catch {
      return false;
    }
  }
}

export const adsService = new AdsService();
