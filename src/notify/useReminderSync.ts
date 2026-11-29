import { useEffect } from 'react';
import { useFinishedWorkouts, useRoutines } from '../data/hooks';
import { nextRoutine } from '../screens/train/TrainToday';
import { useSyncStatus } from '../sync/controller';
import { loadPushSettings, PUSH_CHANGED, pushOnHere, syncMorningReminders } from './push';

/** Keeps the next week of morning reminders ("Today: Push A") in step with the routine rotation. */
export function useReminderSync() {
  const { signedIn } = useSyncStatus();
  const routines = useRoutines();
  const finished = useFinishedWorkouts();
  let name: string | null | undefined;
  if (routines && finished) {
    const lastDone = new Map<number, number>();
    for (const w of finished) if (w.routineId && !lastDone.has(w.routineId)) lastDone.set(w.routineId, w.startedAt);
    name = nextRoutine(routines, lastDone)?.name ?? null;
  }

  useEffect(() => {
    if (!signedIn || name === undefined) return;
    const routine = name;
    const t = window.setTimeout(() => {
      if (!pushOnHere()) return;
      void loadPushSettings()
        .catch(() => undefined)
        .then(() => syncMorningReminders(routine));
    }, 3000);
    // Settings changed in this app: reschedule straight away with what was just saved.
    const onChange = () => void syncMorningReminders(routine);
    window.addEventListener(PUSH_CHANGED, onChange);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener(PUSH_CHANGED, onChange);
    };
  }, [signedIn, name]);
}
