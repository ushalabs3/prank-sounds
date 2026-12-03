import { describe, expect, it } from 'vitest';
import {
  cancelTimerState,
  clampTimerSeconds,
  INITIAL_TIMER_STATE,
  MAX_TIMER_SECONDS,
  MIN_TIMER_SECONDS,
  startTimerState,
  tickTimerState,
} from '@/features/timer/timerLogic';

describe('prank timer state machine', () => {
  it('clamps custom timer durations within bounds', () => {
    expect(clampTimerSeconds(0)).toBe(MIN_TIMER_SECONDS);
    expect(clampTimerSeconds(999)).toBe(MAX_TIMER_SECONDS);
    expect(clampTimerSeconds(Number.NaN)).toBe(MIN_TIMER_SECONDS);
    expect(clampTimerSeconds(15)).toBe(15);
  });

  it('counts down and fires exactly once', () => {
    let state = startTimerState('airhorn_stadium', 3);
    expect(state.status).toBe('running');
    expect(state.remainingSeconds).toBe(3);

    let res = tickTimerState(state);
    expect(res.shouldFire).toBe(false);
    expect(res.next.remainingSeconds).toBe(2);
    state = res.next;

    res = tickTimerState(state);
    expect(res.shouldFire).toBe(false);
    expect(res.next.remainingSeconds).toBe(1);
    state = res.next;

    res = tickTimerState(state);
    expect(res.shouldFire).toBe(true);
    expect(res.next.status).toBe('fired');
    expect(res.next.remainingSeconds).toBe(0);
    state = res.next;

    // Subsequent ticks after firing do not re-fire
    const extra = tickTimerState(state);
    expect(extra.shouldFire).toBe(false);
  });

  it('cancels cleanly and prevents firing', () => {
    const running = startTimerState('doorbell_dingdong', 5);
    const cancelled = cancelTimerState(running);
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.soundId).toBeNull();

    const tickAfterCancel = tickTimerState(cancelled);
    expect(tickAfterCancel.shouldFire).toBe(false);
    expect(cancelTimerState(INITIAL_TIMER_STATE)).toEqual(INITIAL_TIMER_STATE);
  });
});
