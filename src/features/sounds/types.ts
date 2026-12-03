export type SoundCategoryId =
  | 'air-horns'
  | 'haircut'
  | 'doorbell'
  | 'animals'
  | 'cartoon'
  | 'spooky'
  | 'misc';

export interface CategoryMeta {
  id: SoundCategoryId;
  label: string;
  icon: string;
}

export interface SoundManifestEntry {
  id: string;
  label: string;
  category: SoundCategoryId;
  icon: string;
  assetPath: string;
  durationMs: number;
  fileSizeBytes: number;
  format: 'mp3';
  isBonusPack: boolean;
  license: string;
  attribution: string;
  sourceUrl: string;
  sha256: string;
}

export interface SoundItem extends SoundManifestEntry {
  assetModule: number;
}
