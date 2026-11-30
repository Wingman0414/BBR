import { act, renderHook } from '@testing-library/react';
import { LATE_ALARM_MS, useRestAlarm } from './useRestAlarm';

let workout: { id: number; restEndsAt?: number } | undefined;
const played: number[] = [];
const cleared: number[] = [];
vi.mock('../data/hooks', () => ({ useActiveWorkout: () => workout }));
vi.mock('../data/training', () => ({
  updateWorkout: (id: number) => {
    cleared.push(id);
    return Promise.resolve();
  },
}));
vi.mock('./alarm', () => ({ playRestAlarm: () => played.push(Date.now()) }));

beforeEach(() => {
  played.length = 0;
  cleared.length = 0;
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-30T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('useRestAlarm', () => {
  it('plays once when rest ends, on any screen, and clears the rest', () => {
    workout = { id: 7, restEndsAt: Date.now() + 5_000 };
    renderHook(() => useRestAlarm());
    act(() => vi.advanceTimersByTime(4_000));
    expect(played).toHaveLength(0);
    act(() => vi.advanceTimersByTime(2_000));
    expect(played).toHaveLength(1);
    expect(cleared).toEqual([7]);
    act(() => vi.advanceTimersByTime(5_000));
    expect(played).toHaveLength(1);
  });

  it('clears a long-finished rest without a late alarm', () => {
    workout = { id: 3, restEndsAt: Date.now() - LATE_ALARM_MS - 1_000 };
    renderHook(() => useRestAlarm());
    expect(played).toHaveLength(0);
    expect(cleared).toEqual([3]);
  });

  it('does nothing without a rest running', () => {
    workout = { id: 1 };
    renderHook(() => useRestAlarm());
    act(() => vi.advanceTimersByTime(10_000));
    expect(played).toHaveLength(0);
    expect(cleared).toHaveLength(0);
  });
});
