import * as Haptics from 'expo-haptics';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { canShowInterstitial } from '@/features/ads/adFrequency';
import { getSoundById } from '@/features/sounds/catalog';
import type { SoundItem } from '@/features/sounds/types';
import {
  type AppPreferences,
  clampVolume,
  createDefaultPreferences,
  toggleFavoriteId,
} from '@/features/storage/preferences';
import {
  cancelTimerState,
  INITIAL_TIMER_STATE,
  type PrankTimerState,
  startTimerState,
  tickTimerState,
} from '@/features/timer/timerLogic';
import { adsService, type AdsState } from '@/services/adsService';
import { analyticsService } from '@/services/analyticsService';
import { audioService, type PlaybackSnapshot } from '@/services/audioService';
import {
  loadPreferences,
  resetPreferences as resetStoredPreferences,
  savePreferences,
} from '@/services/preferencesStorage';
import { type ShareResult, shareSoundAsset } from '@/services/sharingService';

const HAIRCUT_SOUND_ID = 'haircut_clipper';

interface AppStateContextValue {
  prefs: AppPreferences;
  prefsLoaded: boolean;
  favoriteSet: ReadonlySet<string>;
  playback: PlaybackSnapshot;
  timer: PrankTimerState;
  isHaircutActive: boolean;
  isSharing: boolean;
  ads: AdsState;
  playSound: (sound: SoundItem, options?: { loop?: boolean }) => Promise<void>;
  stopSound: () => void;
  setLoop: (loop: boolean) => void;
  setVolume: (volume: number) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setAnalyticsOptOut: (optOut: boolean) => void;
  toggleFavorite: (soundId: string) => void;
  startTimer: (sound: SoundItem, seconds: number) => void;
  cancelTimer: () => void;
  startHaircut: () => Promise<void>;
  stopHaircut: () => void;
  shareSound: (sound: SoundItem) => Promise<ShareResult>;
  unlockBonusPackWithAd: () => Promise<{ ok: boolean; message: string }>;
  maybeShowInterstitialOnBrowseReturn: () => Promise<void>;
  resetAllPreferences: () => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<AppPreferences>(createDefaultPreferences);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [playback, setPlayback] = useState<PlaybackSnapshot>(() => audioService.getSnapshot());
  const [timer, setTimer] = useState<PrankTimerState>(INITIAL_TIMER_STATE);
  const [isHaircutActive, setIsHaircutActive] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [ads, setAds] = useState<AdsState>(() => adsService.getState());

  const prefsRef = useRef(prefs);
  const appStateRef = useRef<AppStateStatus>((AppState.currentState as AppStateStatus) || 'active');
  const completedActivitiesRef = useRef(0);
  const sessionInterstitialsRef = useRef(0);
  const isFirstSessionRef = useRef(true);

  const persistPrefs = useCallback((updater: (prev: AppPreferences) => AppPreferences) => {
    setPrefs((prev) => {
      const next = updater(prev);
      prefsRef.current = next;
      void savePreferences(next);
      return next;
    });
  }, []);

  // Load preferences & initialize ads/audio listeners
  useEffect(() => {
    let mounted = true;

    loadPreferences().then((loaded) => {
      if (!mounted) return;
      setPrefs(loaded);
      prefsRef.current = loaded;
      audioService.setVolume(loaded.volume);
      setPrefsLoaded(true);
    });

    const unsubAudio = audioService.subscribe((snap) => {
      if (!mounted) return;
      setPlayback(snap);
    });

    const unsubCompleted = audioService.onClipCompleted(() => {
      completedActivitiesRef.current += 1;
    });

    const unsubAds = adsService.subscribe((nextAds) => {
      if (!mounted) return;
      setAds(nextAds);
      analyticsService.setEligibility(nextAds.canRequestAds, prefsRef.current.analyticsOptOut);
    });

    void adsService.initialize();

    return () => {
      mounted = false;
      unsubAudio();
      unsubCompleted();
      unsubAds();
      audioService.release();
    };
  }, []);

  // Update analytics eligibility when opt-out changes
  useEffect(() => {
    analyticsService.setEligibility(ads.canRequestAds, prefs.analyticsOptOut);
  }, [ads.canRequestAds, prefs.analyticsOptOut]);

  // Stop audio, haircut, and cancel timer when app leaves foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      if (nextState !== 'active') {
        audioService.stop();
        setIsHaircutActive(false);
        setTimer((prev) => (prev.status === 'running' ? cancelTimerState(prev) : prev));
      } else if (prevState === 'background') {
        // Returning from background counts as a subsequent session transition
        isFirstSessionRef.current = false;
      }
    });

    return () => sub.remove();
  }, []);

  // Prank timer countdown tick (1s interval, foreground-only)
  useEffect(() => {
    if (timer.status !== 'running') return;

    const id = setInterval(() => {
      if (appStateRef.current !== 'active') {
        setTimer((prev) => cancelTimerState(prev));
        return;
      }

      setTimer((prev) => {
        const { next, shouldFire } = tickTimerState(prev);
        if (shouldFire && prev.soundId) {
          const target = getSoundById(prev.soundId);
          if (target && appStateRef.current === 'active') {
            void audioService.playSound(target, { loop: false });
            analyticsService.logEvent('sound_play', { category: target.category });
            completedActivitiesRef.current += 1;
          }
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [timer.status]);

  // Haircut haptics pulse (opt-in only, foreground-only)
  useEffect(() => {
    if (!isHaircutActive || !prefs.hapticsEnabled) return;
    if (appStateRef.current !== 'active') return;

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    const id = setInterval(() => {
      if (appStateRef.current === 'active') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      }
    }, 180);

    return () => clearInterval(id);
  }, [isHaircutActive, prefs.hapticsEnabled]);

  const playSound = useCallback(
    async (sound: SoundItem, options?: { loop?: boolean }) => {
      if (isHaircutActive) {
        setIsHaircutActive(false);
      }
      if (timer.status === 'running') {
        setTimer((prev) => cancelTimerState(prev));
      }
      await audioService.playSound(sound, options);
      analyticsService.logEvent('sound_play', { category: sound.category });
      if (prefsRef.current.hapticsEnabled) {
        void Haptics.selectionAsync().catch(() => undefined);
      }
    },
    [isHaircutActive, timer.status],
  );

  const stopSound = useCallback(() => {
    audioService.stop();
    setIsHaircutActive(false);
  }, []);

  const setLoop = useCallback((loop: boolean) => {
    audioService.setLoop(loop);
  }, []);

  const setVolume = useCallback(
    (volume: number) => {
      const clamped = clampVolume(volume);
      audioService.setVolume(clamped);
      persistPrefs((prev) => ({ ...prev, volume: clamped }));
    },
    [persistPrefs],
  );

  const setHapticsEnabled = useCallback(
    (enabled: boolean) => {
      persistPrefs((prev) => ({ ...prev, hapticsEnabled: enabled }));
    },
    [persistPrefs],
  );

  const setAnalyticsOptOut = useCallback(
    (optOut: boolean) => {
      persistPrefs((prev) => ({ ...prev, analyticsOptOut: optOut }));
    },
    [persistPrefs],
  );

  const toggleFavorite = useCallback(
    (soundId: string) => {
      const wasFav = prefsRef.current.favorites.includes(soundId);
      persistPrefs((prev) => ({
        ...prev,
        favorites: toggleFavoriteId(prev.favorites, soundId),
      }));
      if (!wasFav) {
        const s = getSoundById(soundId);
        analyticsService.logEvent('favorite_added', s ? { category: s.category } : undefined);
      }
    },
    [persistPrefs],
  );

  const startTimer = useCallback((sound: SoundItem, seconds: number) => {
    audioService.stop();
    setIsHaircutActive(false);
    setTimer(startTimerState(sound.id, seconds));
    analyticsService.logEvent('timer_used', { category: sound.category });
  }, []);

  const cancelTimer = useCallback(() => {
    setTimer((prev) => cancelTimerState(prev));
  }, []);

  const startHaircut = useCallback(async () => {
    const clipper = getSoundById(HAIRCUT_SOUND_ID);
    if (!clipper) return;
    setTimer((prev) => (prev.status === 'running' ? cancelTimerState(prev) : prev));
    setIsHaircutActive(true);
    await audioService.playSound(clipper, { loop: true });
    analyticsService.logEvent('sound_play', { category: 'haircut' });
  }, []);

  const stopHaircut = useCallback(() => {
    setIsHaircutActive(false);
    audioService.stop();
    completedActivitiesRef.current += 1;
  }, []);

  const shareSound = useCallback(async (sound: SoundItem): Promise<ShareResult> => {
    setIsSharing(true);
    try {
      const result = await shareSoundAsset(sound);
      if (result.ok) {
        analyticsService.logEvent('share_completed', { category: sound.category });
      }
      return result;
    } finally {
      setIsSharing(false);
    }
  }, []);

  const unlockBonusPackWithAd = useCallback(async () => {
    if (prefsRef.current.bonusPackUnlocked) {
      return { ok: true, message: 'Bonus pack is already unlocked.' };
    }
    const result = await adsService.showRewardedForBonusPack();
    if (!result.shown) {
      return {
        ok: false,
        message: 'Rewarded ad is not available right now. Core 64 sounds remain free offline.',
      };
    }
    if (!result.earned) {
      return {
        ok: false,
        message: 'Watch the full video to unlock the 8 bonus sounds.',
      };
    }
    persistPrefs((prev) => ({ ...prev, bonusPackUnlocked: true }));
    return { ok: true, message: 'Bonus pack unlocked!' };
  }, [persistPrefs]);

  const maybeShowInterstitialOnBrowseReturn = useCallback(async () => {
    const nowMs = Date.now();
    const eligible = canShowInterstitial({
      adsEnabled: !ads.adsDisabled,
      consentReady: ads.canRequestAds,
      isFirstSession: isFirstSessionRef.current,
      completedActivities: completedActivitiesRef.current,
      sessionInterstitialCount: sessionInterstitialsRef.current,
      lastInterstitialAtMs: prefsRef.current.lastInterstitialAtMs,
      nowMs,
      isPlaybackActive: playback.isPlaying,
      isTimerActive: timer.status === 'running',
      isSharing,
      isHaircutActive,
    });

    if (!eligible) return;
    const shown = await adsService.showInterstitialIfReady();
    if (shown) {
      sessionInterstitialsRef.current += 1;
      persistPrefs((prev) => ({ ...prev, lastInterstitialAtMs: Date.now() }));
    }
  }, [ads.adsDisabled, ads.canRequestAds, isHaircutActive, isSharing, persistPrefs, playback.isPlaying, timer.status]);

  const resetAllPreferences = useCallback(async () => {
    audioService.stop();
    setIsHaircutActive(false);
    setTimer(INITIAL_TIMER_STATE);
    const defaults = await resetStoredPreferences();
    setPrefs(defaults);
    prefsRef.current = defaults;
    audioService.setVolume(defaults.volume);
  }, []);

  const favoriteSet = useMemo(() => new Set(prefs.favorites), [prefs.favorites]);

  const value = useMemo<AppStateContextValue>(
    () => ({
      prefs,
      prefsLoaded,
      favoriteSet,
      playback,
      timer,
      isHaircutActive,
      isSharing,
      ads,
      playSound,
      stopSound,
      setLoop,
      setVolume,
      setHapticsEnabled,
      setAnalyticsOptOut,
      toggleFavorite,
      startTimer,
      cancelTimer,
      startHaircut,
      stopHaircut,
      shareSound,
      unlockBonusPackWithAd,
      maybeShowInterstitialOnBrowseReturn,
      resetAllPreferences,
    }),
    [
      prefs,
      prefsLoaded,
      favoriteSet,
      playback,
      timer,
      isHaircutActive,
      isSharing,
      ads,
      playSound,
      stopSound,
      setLoop,
      setVolume,
      setHapticsEnabled,
      setAnalyticsOptOut,
      toggleFavorite,
      startTimer,
      cancelTimer,
      startHaircut,
      stopHaircut,
      shareSound,
      unlockBonusPackWithAd,
      maybeShowInterstitialOnBrowseReturn,
      resetAllPreferences,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
