import { describe, expect, it } from 'vitest';
import {
  clampVolume,
  createDefaultPreferences,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_VOLUME,
  parseStoredPreferences,
  toggleFavoriteId,
} from '@/features/storage/preferences';

describe('preferences persistence logic', () => {
  it('returns safe defaults for null or corrupt storage', () => {
    expect(parseStoredPreferences(null)).toEqual(createDefaultPreferences());
    expect(parseStoredPreferences('{not-json')).toEqual(createDefaultPreferences());
    expect(parseStoredPreferences('[]')).toEqual(createDefaultPreferences());
  });

  it('sanitizes out-of-range values and deduplicates favorites', () => {
    const raw = JSON.stringify({
      schemaVersion: 99,
      volume: 2.5,
      hapticsEnabled: true,
      favorites: ['a', 'b', 'a', 123],
      bonusPackUnlocked: true,
      analyticsOptOut: 'invalid',
      lastInterstitialAtMs: -50,
    });
    const parsed = parseStoredPreferences(raw);
    expect(parsed.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(parsed.volume).toBe(1);
    expect(parsed.hapticsEnabled).toBe(true);
    expect(parsed.favorites).toEqual(['a', 'b']);
    expect(parsed.bonusPackUnlocked).toBe(true);
    expect(parsed.analyticsOptOut).toBe(false);
    expect(parsed.lastInterstitialAtMs).toBe(0);
  });

  it('clamps volume safely', () => {
    expect(clampVolume(-0.2)).toBe(0);
    expect(clampVolume(1.5)).toBe(1);
    expect(clampVolume(Number.NaN)).toBe(DEFAULT_VOLUME);
    expect(clampVolume(0.75)).toBe(0.75);
  });

  it('toggles favorite IDs cleanly', () => {
    const added = toggleFavoriteId([], 'airhorn_stadium');
    expect(added).toEqual(['airhorn_stadium']);
    const removed = toggleFavoriteId(added, 'airhorn_stadium');
    expect(removed).toEqual([]);
  });
});
