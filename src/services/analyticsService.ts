import type { SoundCategoryId } from '@/features/sounds/types';

export type AnalyticsEventName =
  | 'sound_play'
  | 'category_view'
  | 'timer_used'
  | 'favorite_added'
  | 'share_completed';

export interface AnalyticsEventParams {
  category?: SoundCategoryId | 'all';
}

/**
 * Thin no-op-safe analytics adapter.
 * Disabled until consent/eligibility is confirmed and user has not opted out.
 * Never logs PII, sound labels, file paths, or user-entered text.
 */
class AnalyticsService {
  private enabled = false;

  setEligibility(canCollect: boolean, userOptOut: boolean): void {
    this.enabled = canCollect && !userOptOut;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  logEvent(_name: AnalyticsEventName, _params?: AnalyticsEventParams): void {
    if (!this.enabled) return;
    // No-op-safe adapter: wire Firebase Analytics here only when
    // google-services.json / GoogleService-Info.plist are supplied by the owner.
  }
}

export const analyticsService = new AnalyticsService();
