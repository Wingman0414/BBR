import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { allExercises } from '../../data/training';
import { useProfile } from '../../data/hooks';
import { computeMilestones, type Milestone } from '../../domain/milestones';

/** All milestones from the logs on this device. Undefined while loading. */
export function useMilestones(): Milestone[] | undefined {
  const units = useProfile()?.units ?? 'metric';
  return useLiveQuery(async () => {
    const [workouts, lib, diaryDays, checkInDays, weighInDays] = await Promise.all([
      db.workouts.where('status').equals('done').toArray(),
      allExercises(),
      db.diary.orderBy('day').uniqueKeys(),
      db.checkIns.toCollection().primaryKeys(),
      db.weight.orderBy('day').uniqueKeys(),
    ]);
    return computeMilestones({
      workouts,
      kinds: Object.fromEntries(lib.map((x) => [x.id, x.kind])),
      diaryDays: diaryDays as string[],
      checkInDays: checkInDays as string[],
      weighInDays: weighInDays as string[],
      units,
    });
  }, [units]);
}
