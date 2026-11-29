import { useMemo } from 'react';
import type { Exercise } from '../../domain/exercises';
import type { WorkoutLike } from '../../domain/training';
import { MAP_MUSCLES, SHADE_LABEL, muscleSets, shadeLevel, type MapMuscle } from '../../domain/muscleBalance';

interface Region {
  m: MapMuscle;
  /** Path for the figure's left half (viewer's left); the right half is mirrored. */
  d: string;
}

/**
 * BBR's own anatomical outline, drawn for BBR (not traced from any product or atlas).
 * 200 × 400 per figure; each region is drawn once and mirrored across x = 100.
 */
const SILHOUETTE =
  'M100,62 L92,62 C91,70 90,74 88,78 C78,82 64,86 54,92 C44,97 40,108 40,122 C38,140 36,156 38,172 C34,190 30,212 30,232 C28,242 26,254 28,264 C30,272 38,272 40,262 C42,250 44,240 46,232 C50,212 54,192 54,176 C56,160 58,142 62,128 L64,124 C66,150 70,180 72,200 C70,214 66,224 66,236 C62,262 62,290 68,320 C66,340 66,360 72,380 C74,388 70,396 74,398 L96,398 C94,388 92,382 92,374 C94,350 92,334 92,320 C94,296 98,270 100,252 Z';

const ARMS: Region[] = [
  { m: 'shoulders', d: 'M56,93 C46,98 41,108 41,124 C44,128 48,130 52,128 C54,118 58,106 66,98 C64,94 60,92 56,93 Z' },
  { m: 'forearms', d: 'M38,176 C34,194 32,212 32,228 C36,232 42,232 46,228 C50,210 52,194 52,178 C48,180 42,180 38,176 Z' },
];
const UPPER_ARM = 'M42,130 C40,146 40,158 42,168 C48,171 52,169 54,166 C56,152 58,140 58,130 C52,134 46,134 42,130 Z';

const FRONT: Region[] = [
  { m: 'neck', d: 'M92,64 C91,70 90,74 89,79 L98,84 L98,66 Z' },
  { m: 'upper back', d: 'M88,81 C78,85 66,88 58,92 C68,94 80,93 92,88 Z' },
  ...ARMS,
  { m: 'biceps', d: UPPER_ARM },
  { m: 'chest', d: 'M68,98 C62,104 58,114 56,126 C64,136 80,140 96,136 L99,134 L99,99 C88,95 76,95 68,98 Z' },
  { m: 'core', d: 'M86,142 L99,140 L99,228 C92,228 88,222 86,216 Z' },
  { m: 'core', d: 'M66,132 C70,160 72,184 72,204 C76,212 80,218 84,220 L84,144 C78,140 72,136 66,132 Z' },
  { m: 'abductors', d: 'M67,226 C65,236 65,246 66,256 C68,248 72,240 77,236 C73,232 70,229 67,226 Z' },
  { m: 'quads', d: 'M69,240 C65,262 65,290 70,316 C78,320 86,318 90,312 C92,290 92,268 88,250 C82,244 75,240 69,240 Z' },
  { m: 'adductors', d: 'M90,250 C94,262 96,280 95,296 C98,280 99,266 99,255 C96,251 93,249 90,250 Z' },
  { m: 'calves', d: 'M68,330 C66,346 68,362 72,376 C74,366 77,350 77,334 C75,330 71,328 68,330 Z' },
];

const BACK: Region[] = [
  { m: 'upper back', d: 'M92,66 C90,74 88,78 86,80 C76,84 64,88 57,92 C68,98 80,106 89,124 L99,138 L99,66 Z' },
  ...ARMS,
  { m: 'triceps', d: UPPER_ARM },
  { m: 'lats', d: 'M63,110 C65,130 68,152 74,182 C78,190 84,190 88,184 C90,166 91,150 91,140 C82,130 72,120 63,110 Z' },
  { m: 'lower back', d: 'M93,146 C93,170 91,196 89,222 L99,224 L99,144 Z' },
  { m: 'abductors', d: 'M69,212 C67,218 66,224 67,230 C74,226 81,223 88,222 C83,214 76,211 69,212 Z' },
  { m: 'glutes', d: 'M69,233 C66,244 66,256 72,266 C80,272 92,272 99,266 L99,232 C90,227 79,228 69,233 Z' },
  { m: 'hamstrings', d: 'M68,276 C66,292 68,306 72,318 C80,322 88,320 92,314 C94,300 94,286 92,274 C84,277 76,278 68,276 Z' },
  { m: 'adductors', d: 'M93,274 C95,286 96,296 95,306 C98,296 99,286 99,272 Z' },
  { m: 'calves', d: 'M68,330 C64,344 66,360 72,372 C78,374 84,372 88,366 C92,354 92,340 90,328 C84,324 74,324 68,330 Z' },
];

const cap = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const MIRROR = 'matrix(-1 0 0 1 200 0)';

function Figure({ regions, sets, label, abs }: { regions: Region[]; sets: Record<MapMuscle, number>; label: string; abs: boolean }) {
  const half = (mirror: boolean) =>
    regions.map((g, i) => (
      <path key={`${mirror ? 'r' : 'l'}${i}`} className={`mm-region mm-l${shadeLevel(sets[g.m])}`} data-muscle={g.m} d={g.d} transform={mirror ? MIRROR : undefined}>
        <title>{`${cap(g.m)}: ${fmt(sets[g.m])} sets`}</title>
      </path>
    ));
  return (
    <figure className="mm-figure">
      <svg viewBox="0 0 200 404" aria-hidden="true" focusable="false">
        <ellipse className="mm-base" cx="100" cy="36" rx="20" ry="26" />
        <path className="mm-base" d={SILHOUETTE} />
        <path className="mm-base" d={SILHOUETTE} transform={MIRROR} />
        {/* Fill again without a stroke so the two halves join with no seam down the middle. */}
        <path className="mm-fill" d={SILHOUETTE} />
        <path className="mm-fill" d={SILHOUETTE} transform={MIRROR} />
        {half(false)}
        {half(true)}
        {abs && [164, 188, 210].map((y) => <line key={y} className="mm-line" x1="87" x2="113" y1={y} y2={y} />)}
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
        <Figure regions={FRONT} sets={sets} label="Front" abs />
        <Figure regions={BACK} sets={sets} label="Back" abs={false} />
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
