import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SoundItem } from '@/features/sounds/types';

export interface ShareResult {
  ok: boolean;
  reason?: string;
}

export async function shareSoundAsset(sound: SoundItem): Promise<ShareResult> {
  try {
    const available = await Sharing.isAvailableAsync();
    if (!available) {
      return {
        ok: false,
        reason: 'Sharing is not available on this device.',
      };
    }

    const asset = Asset.fromModule(sound.assetModule);
    if (!asset.localUri) {
      await asset.downloadAsync();
    }
    const sourceUri = asset.localUri ?? asset.uri;
    if (!sourceUri) {
      return {
        ok: false,
        reason: 'Unable to locate bundled audio file for sharing.',
      };
    }

    const targetFile = new File(Paths.cache, `${sound.id}.${sound.format}`);
    if (targetFile.exists) {
      targetFile.delete();
    }

    const sourceFile = new File(sourceUri);
    sourceFile.copy(targetFile);

    await Sharing.shareAsync(targetFile.uri, {
      mimeType: 'audio/mpeg',
      dialogTitle: `Share "${sound.label}" (${sound.attribution})`,
      UTI: 'public.mp3',
    });

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to share sound.';
    return { ok: false, reason: message };
  }
}
