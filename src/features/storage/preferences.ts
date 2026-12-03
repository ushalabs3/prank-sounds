export const PREFERENCES_STORAGE_KEY = 'pranksounds.preferences.v1';
export const CURRENT_SCHEMA_VERSION = 1;
export const DEFAULT_VOLUME = 0.7;

export interface AppPreferences {
  schemaVersion: number;
  volume: number;
  hapticsEnabled: boolean;
  favorites: string[];
  bonusPackUnlocked: boolean;
  analyticsOptOut: boolean;
  lastInterstitialAtMs: number;
}

export function createDefaultPreferences(): AppPreferences {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    volume: DEFAULT_VOLUME,
    hapticsEnabled: false, // Opt-in by default
    favorites: [],
    bonusPackUnlocked: false,
    analyticsOptOut: false,
    lastInterstitialAtMs: 0,
  };
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

export function parseStoredPreferences(raw: string | null): AppPreferences {
  const defaults = createDefaultPreferences();
  if (!raw) return defaults;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return defaults;
    }
    const obj = parsed as Record<string, unknown>;
    const favorites = Array.isArray(obj.favorites)
      ? Array.from(new Set(obj.favorites.filter((x): x is string => typeof x === 'string')))
      : defaults.favorites;

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      volume: typeof obj.volume === 'number' ? clampVolume(obj.volume) : defaults.volume,
      hapticsEnabled:
        typeof obj.hapticsEnabled === 'boolean' ? obj.hapticsEnabled : defaults.hapticsEnabled,
      favorites,
      bonusPackUnlocked:
        typeof obj.bonusPackUnlocked === 'boolean'
          ? obj.bonusPackUnlocked
          : defaults.bonusPackUnlocked,
      analyticsOptOut:
        typeof obj.analyticsOptOut === 'boolean' ? obj.analyticsOptOut : defaults.analyticsOptOut,
      lastInterstitialAtMs:
        typeof obj.lastInterstitialAtMs === 'number' &&
        Number.isFinite(obj.lastInterstitialAtMs) &&
        obj.lastInterstitialAtMs >= 0
          ? obj.lastInterstitialAtMs
          : defaults.lastInterstitialAtMs,
    };
  } catch {
    return defaults;
  }
}

export function toggleFavoriteId(favorites: readonly string[], soundId: string): string[] {
  if (favorites.includes(soundId)) {
    return favorites.filter((id) => id !== soundId);
  }
  return [...favorites, soundId];
}
