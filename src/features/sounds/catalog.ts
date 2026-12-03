import manifestData from '@/assets/sounds/manifest.json';
import { SOUND_REQUIRES } from './soundRequires';
import type { CategoryMeta, SoundCategoryId, SoundItem, SoundManifestEntry } from './types';

export const CATEGORIES: readonly CategoryMeta[] = [
  { id: 'air-horns', label: 'Air Horns', icon: 'megaphone-outline' },
  { id: 'haircut', label: 'Haircut', icon: 'cut-outline' },
  { id: 'doorbell', label: 'Doorbell', icon: 'notifications-outline' },
  { id: 'animals', label: 'Animals', icon: 'paw-outline' },
  { id: 'cartoon', label: 'Cartoon', icon: 'sparkles-outline' },
  { id: 'spooky', label: 'Spooky', icon: 'skull-outline' },
  { id: 'misc', label: 'Misc', icon: 'apps-outline' },
] as const;

export const SOUNDS: readonly SoundItem[] = (manifestData as SoundManifestEntry[]).map((entry) => {
  const assetModule = SOUND_REQUIRES[entry.id];
  if (assetModule === undefined) {
    throw new Error(`Missing static require for sound: ${entry.id}`);
  }
  return {
    ...entry,
    assetModule,
  };
});

export const CORE_SOUNDS: readonly SoundItem[] = SOUNDS.filter((s) => !s.isBonusPack);
export const BONUS_SOUNDS: readonly SoundItem[] = SOUNDS.filter((s) => s.isBonusPack);

const SOUND_MAP = new Map<string, SoundItem>(SOUNDS.map((s) => [s.id, s]));

export function getSoundById(id: string): SoundItem | undefined {
  return SOUND_MAP.get(id);
}

export function getCategoryLabel(categoryId: SoundCategoryId): string {
  return CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId;
}

export interface FilterSoundsOptions {
  query?: string;
  category?: SoundCategoryId | 'all';
  favoritesOnly?: boolean;
  favoriteIds?: ReadonlySet<string>;
  includeBonus?: boolean;
}

export function filterSounds(
  sounds: readonly SoundItem[],
  options: FilterSoundsOptions = {},
): SoundItem[] {
  const normalizedQuery = (options.query ?? '').trim().toLowerCase();
  const category = options.category ?? 'all';
  const favoritesOnly = options.favoritesOnly ?? false;
  const favoriteIds = options.favoriteIds;
  const includeBonus = options.includeBonus ?? true;

  return sounds.filter((sound) => {
    if (!includeBonus && sound.isBonusPack) {
      return false;
    }
    if (category !== 'all' && sound.category !== category) {
      return false;
    }
    if (favoritesOnly && (!favoriteIds || !favoriteIds.has(sound.id))) {
      return false;
    }
    if (normalizedQuery.length > 0) {
      const catLabel = getCategoryLabel(sound.category).toLowerCase();
      const matchesLabel = sound.label.toLowerCase().includes(normalizedQuery);
      const matchesCategory = catLabel.includes(normalizedQuery) || sound.category.includes(normalizedQuery);
      if (!matchesLabel && !matchesCategory) {
        return false;
      }
    }
    return true;
  });
}
