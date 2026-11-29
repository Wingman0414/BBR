import { act, renderHook } from '@testing-library/react';
import { useRestPush } from './useRestPush';

const calls: (number | null)[] = [];
vi.mock('./push', () => ({
  syncRestAlarm: (endsAt: number | null) => {
    calls.push(endsAt);
    return Promise.resolve();
  },
}));

let visibility: DocumentVisibilityState = 'visible';
beforeAll(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
});
beforeEach(() => {
  calls.length = 0;
  visibility = 'visible';
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-28T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const hide = () => {
  visibility = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('useRestPush', () => {
  it('schedules the push when rest starts and cancels it on skip', () => {
    const end = Date.now() + 90_000;
    const { rerender } = renderHook(({ e }) => useRestPush(e, 'Bench press'), { initialProps: { e: end as number | undefined } });
    expect(calls).toEqual([end]);
    rerender({ e: undefined });
    expect(calls).toEqual([end, null]);
  });

  it('withdraws the push when the app is on screen near the end, and reschedules if hidden', () => {
    const end = Date.now() + 30_000;
    renderHook(() => useRestPush(end, 'Squat'));
    act(() => vi.advanceTimersByTime(24_500));
    expect(calls).toEqual([end, null]);
    act(() => hide());
    expect(calls).toEqual([end, null, end]);
  });

  it('keeps the push when rest runs out while the app is hidden', () => {
    const end = Date.now() + 20_000;
    const { rerender } = renderHook(({ e }) => useRestPush(e, undefined), { initialProps: { e: end as number | undefined } });
    act(() => hide());
    act(() => vi.advanceTimersByTime(21_000));
    rerender({ e: undefined });
    expect(calls).toEqual([end]);
  });

  it('reschedules when leaving the logger after the push was withdrawn', () => {
    const end = Date.now() + 10_000;
    const { unmount } = renderHook(() => useRestPush(end, undefined));
    act(() => vi.advanceTimersByTime(4_100));
    expect(calls).toEqual([end, null]);
    unmount();
    expect(calls).toEqual([end, null, end]);
  });

  it('moves the push when rest is changed by ±15 s', () => {
    const end = Date.now() + 60_000;
    const { rerender } = renderHook(({ e }) => useRestPush(e, undefined), { initialProps: { e: end } });
    rerender({ e: end + 15_000 });
    expect(calls).toEqual([end, end + 15_000]);
  });
});
