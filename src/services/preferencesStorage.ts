import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  type AppPreferences,
  createDefaultPreferences,
  parseStoredPreferences,
  PREFERENCES_STORAGE_KEY,
} from '@/features/storage/preferences';

export async function loadPreferences(): Promise<AppPreferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFERENCES_STORAGE_KEY);
    return parseStoredPreferences(raw);
  } catch {
    return createDefaultPreferences();
  }
}

export async function savePreferences(prefs: AppPreferences): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Non-fatal: keep in-memory state if storage write fails
  }
}

export async function resetPreferences(): Promise<AppPreferences> {
  const defaults = createDefaultPreferences();
  try {
    await AsyncStorage.removeItem(PREFERENCES_STORAGE_KEY);
  } catch {
    // Non-fatal
  }
  return defaults;
}
