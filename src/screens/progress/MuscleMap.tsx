import { useMemo } from 'react';
import type { Exercise } from '../../domain/exercises';
import type { WorkoutLike } from '../../domain/training';
import { MAP_MUSCLES, SHADE_LABEL, muscleSets, shadeLevel, type MapMuscle } from '../../domain/muscleBalance';

interface Region {
  m: MapMuscle;
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
}

/** BBR's own simple body outline: rounded blocks, front and back, 100 × 200 each. */
const FRONT: Region[] = [
  { m: 'neck', x: 44, y: 27, w: 12, h: 8, r: 3 },
  { m: 'shoulders', x: 21, y: 35, w: 14, h: 15, r: 7 },
  { m: 'shoulders', x: 65, y: 35, w: 14, h: 15, r: 7 },
  { m: 'chest', x: 35, y: 37, w: 14.5, h: 19, r: 5 },
  { m: 'chest', x: 50.5, y: 37, w: 14.5, h: 19, r: 5 },
  { m: 'biceps', x: 17, y: 52, w: 11, h: 25, r: 5 },
  { m: 'biceps', x: 72, y: 52, w: 11, h: 25, r: 5 },
  { m: 'forearms', x: 13, y: 79, w: 10, h: 28, r: 5 },
  { m: 'forearms', x: 77, y: 79, w: 10, h: 28, r: 5 },
  { m: 'core', x: 37, y: 58, w: 26, h: 38, r: 6 },
  { m: 'abductors', x: 29, y: 97, w: 7, h: 16, r: 3.5 },
  { m: 'abductors', x: 64, y: 97, w: 7, h: 16, r: 3.5 },
  { m: 'quads', x: 34, y: 99, w: 13, h: 47, r: 6 },
  { m: 'quads', x: 53, y: 99, w: 13, h: 47, r: 6 },
  { m: 'adductors', x: 47.5, y: 101, w: 5, h: 30, r: 2.5 },
];

const BACK: Region[] = [
  { m: 'neck', x: 44, y: 27, w: 12, h: 8, r: 3 },
  { m: 'shoulders', x: 21, y: 35, w: 14, h: 15, r: 7 },
  { m: 'shoulders', x: 65, y: 35, w: 14, h: 15, r: 7 },
  { m: 'upper back', x: 36, y: 35, w: 28, h: 18, r: 5 },
  { m: 'lats', x: 33, y: 55, w: 13, h: 24, r: 5 },
  { m: 'lats', x: 54, y: 55, w: 13, h: 24, r: 5 },
  { m: 'lower back', x: 40, y: 80, w: 20, h: 15, r: 4 },
  { m: 'triceps', x: 17, y: 52, w: 11, h: 25, r: 5 },
  { m: 'triceps', x: 72, y: 52, w: 11, h: 25, r: 5 },
  { m: 'forearms', x: 13, y: 79, w: 10, h: 28, r: 5 },
  { m: 'forearms', x: 77, y: 79, w: 10, h: 28, r: 5 },
  { m: 'abductors', x: 29, y: 97, w: 7, h: 16, r: 3.5 },
  { m: 'abductors', x: 64, y: 97, w: 7, h: 16, r: 3.5 },
  { m: 'glutes', x: 36, y: 96, w: 13.5, h: 19, r: 6.5 },
  { m: 'glutes', x: 50.5, y: 96, w: 13.5, h: 19, r: 6.5 },
  { m: 'hamstrings', x: 35, y: 117, w: 13, h: 31, r: 6 },
  { m: 'hamstrings', x: 52, y: 117, w: 13, h: 31, r: 6 },
  { m: 'calves', x: 35.5, y: 151, w: 11, h: 32, r: 5.5 },
  { m: 'calves', x: 53.5, y: 151, w: 11, h: 32, r: 5.5 },
];

const cap = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Figure({ regions, sets, label, shins }: { regions: Region[]; sets: Record<MapMuscle, number>; label: string; shins: boolean }) {
  return (
    <figure className="mm-figure">
      <svg viewBox="0 0 100 200" aria-hidden="true" focusable="false">
        <circle className="mm-base" cx="50" cy="15" r="11" />
        {shins && (
          <>
            <rect className="mm-base" x="36" y="149" width="10" height="38" rx="5" />
            <rect className="mm-base" x="54" y="149" width="10" height="38" rx="5" />
          </>
        )}
        {regions.map((g, i) => (
          <rect key={i} className={`mm-region mm-l${shadeLevel(sets[g.m])}`} data-muscle={g.m} x={g.x} y={g.y} width={g.w} height={g.h} rx={g.r ?? 4}>
            <title>{`${cap(g.m)}: ${fmt(sets[g.m])} sets`}</title>
          </rect>
        ))}
      </svg>
      <figcaption className="xsmall muted">{label}</figcaption>
    </figure>
  );
}

const DAY = 86_400_000;

/** Muscle balance map: working sets per muscle over the last 7 days. */
export function MuscleMap({ workouts, exercises, now = Date.now() }: { workouts: WorkoutLike[]; exercises: Map<string, Exercise>; now?: number }) {
  const sets = useMemo(() => muscleSets(workouts, exercises, now - 7 * DAY), [workouts, exercises, now]);
  const trained = MAP_MUSCLES.filter((m) => sets[m] > 0).sort((a, b) => sets[b] - sets[a]);
  const missed = MAP_MUSCLES.filter((m) => sets[m] === 0);
  return (
    <section className="card stack" aria-labelledby="mm-title">
      <span className="card-label" id="mm-title">Muscle balance, last 7 days</span>
      <div className="mm-figures">
        <Figure regions={FRONT} sets={sets} label="Front" shins />
        <Figure regions={BACK} sets={sets} label="Back" shins={false} />
      </div>
      <ul className="mm-legend xsmall" aria-label="Shading key">
        {SHADE_LABEL.map((l, i) => (
          <li key={l}><span className={`mm-swatch mm-l${i}`} aria-hidden="true" />{l}</li>
        ))}
      </ul>
      {trained.length === 0 ? (
        <p className="small muted">No working sets in the last 7 days.</p>
      ) : (
        <table className="mm-table small">
          <caption className="visually-hidden">Working sets per muscle, last 7 days</caption>
          <thead><tr><th scope="col">Muscle</th><th scope="col">Sets</th></tr></thead>
          <tbody>
            {trained.map((m) => (
              <tr key={m}><th scope="row">{cap(m)}</th><td className="tabular">{fmt(sets[m])}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {trained.length > 0 && missed.length > 0 && <p className="small muted">Not trained: {missed.join(', ')}.</p>}
      <p className="xsmall muted">Counts done working sets. The main muscle gets 1 set and each helper muscle gets half. Warm-ups are left out.</p>
    </section>
  );
}
