import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// Mock static requires for Node/Vitest environment
vi.mock('@/features/sounds/soundRequires', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'assets/sounds/manifest.json'), 'utf8'),
  ) as Array<{ id: string }>;
  const map: Record<string, number> = {};
  manifest.forEach((item, idx) => {
    map[item.id] = idx + 1;
  });
  return { SOUND_REQUIRES: map };
});

import {
  BONUS_SOUNDS,
  CATEGORIES,
  CORE_SOUNDS,
  filterSounds,
  getSoundById,
  SOUNDS,
} from '@/features/sounds/catalog';

describe('sound catalog integrity', () => {
  it('ships at least 50 distinct core free sounds across all 7 required categories', () => {
    expect(CORE_SOUNDS.length).toBeGreaterThanOrEqual(50);
    expect(BONUS_SOUNDS.length).toBe(8);
    expect(SOUNDS.length).toBe(CORE_SOUNDS.length + BONUS_SOUNDS.length);

    const requiredCategories = [
      'air-horns',
      'haircut',
      'doorbell',
      'animals',
      'cartoon',
      'spooky',
      'misc',
    ];
    const present = new Set(CORE_SOUNDS.map((s) => s.category));
    for (const cat of requiredCategories) {
      expect(present.has(cat as (typeof CATEGORIES)[number]['id'])).toBe(true);
    }
  });

  it('has unique IDs, unique SHA-256 hashes, valid durations, and bundled files', () => {
    const ids = new Set<string>();
    const hashes = new Set<string>();
    for (const sound of SOUNDS) {
      expect(ids.has(sound.id)).toBe(false);
      ids.add(sound.id);

      expect(hashes.has(sound.sha256)).toBe(false);
      hashes.add(sound.sha256);

      expect(sound.durationMs).toBeGreaterThanOrEqual(300);
      expect(sound.durationMs).toBeLessThanOrEqual(15000);
      expect(fs.existsSync(path.resolve(process.cwd(), sound.assetPath))).toBe(true);
    }
  });

  it('filters by query, category, favorites, and bonus pack unlock', () => {
    const hornMatches = filterSounds(SOUNDS, { query: 'foghorn', includeBonus: false });
    expect(hornMatches.some((s) => s.id === 'airhorn_foghorn')).toBe(true);

    const categoryMatches = filterSounds(SOUNDS, { category: 'haircut', includeBonus: false });
    expect(categoryMatches.length).toBeGreaterThanOrEqual(8);
    expect(categoryMatches.every((s) => s.category === 'haircut')).toBe(true);

    const favSet = new Set(['airhorn_stadium', 'animal_rooster']);
    const favMatches = filterSounds(SOUNDS, {
      favoritesOnly: true,
      favoriteIds: favSet,
      includeBonus: false,
    });
    expect(favMatches.map((s) => s.id).sort()).toEqual(['airhorn_stadium', 'animal_rooster']);

    const lockedBonus = filterSounds(SOUNDS, { includeBonus: false });
    expect(lockedBonus.some((s) => s.isBonusPack)).toBe(false);

    const unlockedBonus = filterSounds(SOUNDS, { includeBonus: true });
    expect(unlockedBonus.some((s) => s.isBonusPack)).toBe(true);
  });

  it('resolves sounds by ID', () => {
    expect(getSoundById('haircut_clipper')?.label).toBe('Electric Clipper');
    expect(getSoundById('nonexistent_id')).toBeUndefined();
  });
});
