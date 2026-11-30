import { useEffect, useRef } from 'react';
import { useActiveWorkout } from '../data/hooks';
import { updateWorkout } from '../data/training';
import { playRestAlarm } from './alarm';

/** A rest that ended longer ago than this (app was closed or the phone asleep) is cleared without a late alarm. */
export const LATE_ALARM_MS = 60_000;

/**
 * Plays the rest alarm when rest ends, on any screen of the app (v0.8q). Mounted once in the app shell,
 * so leaving the workout screen mid-rest no longer silences it. Checks every half second and again
 * whenever the app comes back to the front.
 */
export function useRestAlarm() {
  const workout = useActiveWorkout();
  const endsAt = workout?.restEndsAt;
  const id = workout?.id;
  const fired = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!endsAt || id === undefined) return;
    const check = () => {
      const now = Date.now();
      if (now < endsAt || fired.current === endsAt) return;
      fired.current = endsAt;
      if (now - endsAt <= LATE_ALARM_MS) playRestAlarm();
      void updateWorkout(id, { restEndsAt: undefined, restTotalSec: undefined });
    };
    check();
    const t = window.setInterval(check, 500);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, [endsAt, id]);
}
