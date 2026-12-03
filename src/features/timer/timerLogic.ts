export const PRESET_TIMER_SECONDS = [3, 5, 10, 15, 30] as const;
export const MIN_TIMER_SECONDS = 1;
export const MAX_TIMER_SECONDS = 300;

export type TimerStatus = 'idle' | 'running' | 'fired' | 'cancelled';

export interface PrankTimerState {
  status: TimerStatus;
  soundId: string | null;
  totalSeconds: number;
  remainingSeconds: number;
}

export const INITIAL_TIMER_STATE: PrankTimerState = {
  status: 'idle',
  soundId: null,
  totalSeconds: 0,
  remainingSeconds: 0,
};

export function clampTimerSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return MIN_TIMER_SECONDS;
  const rounded = Math.round(seconds);
  return Math.max(MIN_TIMER_SECONDS, Math.min(MAX_TIMER_SECONDS, rounded));
}

export function startTimerState(soundId: string, seconds: number): PrankTimerState {
  const clamped = clampTimerSeconds(seconds);
  return {
    status: 'running',
    soundId,
    totalSeconds: clamped,
    remainingSeconds: clamped,
  };
}

export function tickTimerState(state: PrankTimerState): {
  next: PrankTimerState;
  shouldFire: boolean;
} {
  if (state.status !== 'running') {
    return { next: state, shouldFire: false };
  }
  const nextRemaining = state.remainingSeconds - 1;
  if (nextRemaining <= 0) {
    return {
      next: {
        ...state,
        status: 'fired',
        remainingSeconds: 0,
      },
      shouldFire: true,
    };
  }
  return {
    next: {
      ...state,
      remainingSeconds: nextRemaining,
    },
    shouldFire: false,
  };
}

export function cancelTimerState(state: PrankTimerState): PrankTimerState {
  if (state.status !== 'running') {
    return INITIAL_TIMER_STATE;
  }
  return {
    ...INITIAL_TIMER_STATE,
    status: 'cancelled',
  };
}
