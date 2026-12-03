import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { SoundItem } from '@/features/sounds/types';

export interface PlaybackSnapshot {
  activeSoundId: string | null;
  isPlaying: boolean;
  isLooping: boolean;
}

type PlaybackListener = (snapshot: PlaybackSnapshot) => void;
type CompletionListener = (soundId: string) => void;

class AudioPlaybackService {
  private player: AudioPlayer | null = null;
  private statusSubscription: { remove: () => void } | null = null;
  private activeSoundId: string | null = null;
  private isPlaying = false;
  private isLooping = false;
  private volume = 0.7;
  private audioModeConfigured = false;
  private listeners = new Set<PlaybackListener>();
  private completionListeners = new Set<CompletionListener>();

  subscribe(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  onClipCompleted(listener: CompletionListener): () => void {
    this.completionListeners.add(listener);
    return () => {
      this.completionListeners.delete(listener);
    };
  }

  getSnapshot(): PlaybackSnapshot {
    return {
      activeSoundId: this.activeSoundId,
      isPlaying: this.isPlaying,
      isLooping: this.isLooping,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((listener) => listener(snap));
  }

  private async ensureAudioMode(): Promise<void> {
    if (this.audioModeConfigured) return;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        interruptionMode: 'doNotMix',
        allowsRecording: false,
      });
      this.audioModeConfigured = true;
    } catch {
      // Continue with default mode if platform rejects a field
    }
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.volume = clamped;
    if (this.player) {
      try {
        this.player.volume = clamped;
      } catch {
        // Ignore if player already released
      }
    }
  }

  setLoop(loop: boolean): void {
    this.isLooping = loop;
    if (this.player) {
      try {
        this.player.loop = loop;
      } catch {
        // Ignore if player already released
      }
    }
    this.emit();
  }

  async playSound(sound: SoundItem, options?: { loop?: boolean }): Promise<void> {
    await this.ensureAudioMode();

    const loop = options?.loop ?? false;

    // Instant replay if same sound is already loaded
    if (this.player && this.activeSoundId === sound.id) {
      try {
        this.isLooping = loop;
        this.player.loop = loop;
        this.player.volume = this.volume;
        await this.player.seekTo(0);
        this.player.play();
        this.isPlaying = true;
        this.emit();
        return;
      } catch {
        // Fall through to recreate player
      }
    }

    this.releasePlayerOnly();

    const player = createAudioPlayer(sound.assetModule, { updateInterval: 150 });
    player.volume = this.volume;
    player.loop = loop;

    this.player = player;
    this.activeSoundId = sound.id;
    this.isLooping = loop;
    this.isPlaying = true;

    this.statusSubscription = player.addListener('playbackStatusUpdate', (status) => {
      if (this.player !== player) return;

      if (status.didJustFinish && !this.isLooping) {
        const finishedId = this.activeSoundId;
        this.isPlaying = false;
        this.activeSoundId = null;
        this.emit();
        if (finishedId) {
          this.completionListeners.forEach((cb) => cb(finishedId));
        }
        return;
      }

      if (!status.playing && this.isPlaying && status.currentTime > 0 && !status.isBuffering) {
        // External audio interruption or pause
        this.isPlaying = false;
        this.emit();
      }
    });

    player.play();
    this.emit();
  }

  stop(): void {
    const wasPlaying = this.isPlaying || this.activeSoundId !== null;
    this.releasePlayerOnly();
    this.activeSoundId = null;
    this.isPlaying = false;
    this.isLooping = false;
    if (wasPlaying) {
      this.emit();
    }
  }

  private releasePlayerOnly(): void {
    if (this.statusSubscription) {
      try {
        this.statusSubscription.remove();
      } catch {
        // Ignore
      }
      this.statusSubscription = null;
    }
    if (this.player) {
      try {
        this.player.pause();
        this.player.remove();
      } catch {
        // Ignore
      }
      this.player = null;
    }
  }

  release(): void {
    this.stop();
    this.listeners.clear();
    this.completionListeners.clear();
  }
}

export const audioService = new AudioPlaybackService();
