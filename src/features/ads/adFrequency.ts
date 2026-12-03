export const MIN_COMPLETED_ACTIVITIES_FOR_INTERSTITIAL = 3;
export const INTERSTITIAL_COOLDOWN_MS = 180_000; // 3 minutes
export const MAX_INTERSTITIALS_PER_SESSION = 3;

export interface InterstitialEligibilityInput {
  adsEnabled: boolean;
  consentReady: boolean;
  isFirstSession: boolean;
  completedActivities: number;
  sessionInterstitialCount: number;
  lastInterstitialAtMs: number;
  nowMs: number;
  isPlaybackActive: boolean;
  isTimerActive: boolean;
  isSharing: boolean;
  isHaircutActive: boolean;
}

export function canShowInterstitial(input: InterstitialEligibilityInput): boolean {
  if (!input.adsEnabled || !input.consentReady) return false;
  if (input.isFirstSession) return false;
  if (input.isPlaybackActive || input.isTimerActive || input.isSharing || input.isHaircutActive) {
    return false;
  }
  if (input.completedActivities < MIN_COMPLETED_ACTIVITIES_FOR_INTERSTITIAL) {
    return false;
  }
  if (input.sessionInterstitialCount >= MAX_INTERSTITIALS_PER_SESSION) {
    return false;
  }
  if (input.lastInterstitialAtMs > 0 && input.nowMs - input.lastInterstitialAtMs < INTERSTITIAL_COOLDOWN_MS) {
    return false;
  }
  return true;
}
