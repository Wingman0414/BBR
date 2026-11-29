import { useEffect, useRef } from 'react';
import { syncRestAlarm } from './push';

/** How long before rest ends an on-screen app withdraws its push, so only the in-app alarm sounds. */
export const WITHDRAW_MS = 6000;

/**
 * Keeps the "rest is over" push in step with the rest timer.
 * - A new or changed end time schedules the push (it reaches a locked phone or closed app).
 * - Skip cancels it. A rest that ran out while the app was hidden is left alone: the push is on its way.
 * - If the app is on screen 6 seconds before the end, the push is withdrawn and the in-app alarm plays.
 *   Hiding the app or leaving the logger after that schedules it again.
 */
export function useRestPush(endsAt: number | undefined, label: string | undefined) {
  const onServer = useRef<number | null>(null);
  const withdrawn = useRef<number | null>(null);
  const labelRef = useRef(label);
  useEffect(() => {
    labelRef.current = label;
  }, [label]);

  useEffect(() => {
    const visible = () => document.visibilityState === 'visible';
    if (endsAt === undefined) {
      const was = onServer.current;
      onServer.current = null;
      withdrawn.current = null;
      if (was !== null && (was > Date.now() + 500 || visible())) void syncRestAlarm(null);
      return;
    }
    if (onServer.current !== endsAt) {
      onServer.current = endsAt;
      withdrawn.current = null;
      void syncRestAlarm(endsAt, labelRef.current);
    }
    const reschedule = () => {
      if (withdrawn.current === endsAt && endsAt - Date.now() > 1500) {
        withdrawn.current = null;
        onServer.current = endsAt;
        void syncRestAlarm(endsAt, labelRef.current);
      }
    };
    const t = window.setTimeout(() => {
      if (visible() && onServer.current === endsAt) {
        withdrawn.current = endsAt;
        onServer.current = null;
        void syncRestAlarm(null);
      }
    }, Math.max(0, endsAt - Date.now() - WITHDRAW_MS));
    const onVis = () => !visible() && reschedule();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', reschedule);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', reschedule);
    };
  }, [endsAt]);

  // Leaving the logger while resting: make sure the push is still scheduled.
  useEffect(
    () => () => {
      const end = withdrawn.current;
      if (end !== null && end - Date.now() > 1500) void syncRestAlarm(end, labelRef.current);
    },
    [],
  );
}
