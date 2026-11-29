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
 * 200 × 410 per figure; each region is drawn once and mirrored across x = 100.
 */
const SILHOUETTE =
  'M100,62 L90,60 C89,66 88,70 86,72 C76,74 64,76 56,78 C44,80 38,90 37,104 C36,116 35,130 34,144 C33,152 33,158 34,164 C30,176 28,190 29,204 C27,212 25,222 27,230 C30,236 38,236 40,228 C41,220 40,212 40,206 C44,192 47,178 48,166 C50,150 54,132 60,118 C62,132 66,150 72,166 C74,174 74,180 72,186 C68,196 64,208 63,222 C61,240 62,262 66,280 C68,288 67,294 66,300 C60,316 60,332 66,348 C72,362 80,372 83,384 C80,392 78,400 80,404 L98,404 C98,398 97,392 96,386 C94,372 92,360 93,346 C96,330 96,312 95,294 C96,270 98,246 100,224 Z';

const DELT = 'M56,80 C44,83 39,92 38,106 C39,116 41,124 44,128 C48,120 52,108 58,98 C62,92 66,86 68,82 C64,80 60,79 56,80 Z';
const FOREARM = 'M36,168 C32,180 30,192 31,204 C34,208 38,208 40,205 C43,192 46,180 47,168 C43,171 39,171 36,168 Z';

const FRONT: Region[] = [
  { m: 'neck', d: 'M91,58 C90,64 89,69 88,72 L96,76 C97,70 97,64 97,58 Z' },
  { m: 'upper back', d: 'M87,73 C78,75 66,77 58,79 C68,82 80,82 92,78 Z' },
  { m: 'shoulders', d: DELT },
  { m: 'chest', d: 'M69,84 C62,92 58,104 57,114 C61,122 70,128 84,128 C92,128 97,126 99,124 L99,84 C90,82 78,82 69,84 Z' },
  { m: 'biceps', d: 'M45,130 C42,140 41,150 42,160 C46,164 50,164 52,160 C54,148 56,136 58,124 C54,128 49,130 45,130 Z' },
  { m: 'forearms', d: FOREARM },
  { m: 'core', d: 'M62,124 C64,140 68,154 72,166 C76,170 80,172 84,172 L84,132 C76,132 68,130 62,124 Z' },
  { m: 'core', d: 'M86,132 L99,131 L99,212 C93,210 89,204 87,196 Z' },
  { m: 'abductors', d: 'M70,184 C66,194 64,206 64,216 C68,208 72,200 78,194 C76,190 73,187 70,184 Z' },
  { m: 'quads', d: 'M71,204 C65,228 64,256 67,280 C72,286 79,286 84,281 C88,262 90,240 88,220 C84,211 77,206 71,204 Z' },
  { m: 'quads', d: 'M87,262 C85,272 85,282 88,288 C92,289 95,285 95,277 C94,269 91,263 87,262 Z' },
  { m: 'adductors', d: 'M89,213 C92,224 93,240 91,256 C95,246 98,236 99,226 C96,220 93,216 89,213 Z' },
  { m: 'calves', d: 'M64,304 C60,318 61,334 66,348 C69,338 71,322 70,306 Z' },
  { m: 'calves', d: 'M94,306 C92,318 92,332 93,346 C95,334 96,320 95,306 Z' },
];

const BACK: Region[] = [
  { m: 'upper back', d: 'M91,58 C90,64 89,69 87,73 C78,75 66,77 58,79 C66,84 74,92 82,104 C88,112 94,122 99,132 L99,58 Z' },
  { m: 'shoulders', d: DELT },
  { m: 'upper back', d: 'M64,90 C61,100 61,110 63,118 C70,114 76,108 80,100 C76,94 70,90 64,90 Z' },
  { m: 'lats', d: 'M62,121 C64,136 68,150 74,164 C80,170 86,170 90,166 C92,152 93,140 92,129 C86,124 80,116 76,108 C71,114 66,119 62,121 Z' },
  { m: 'lower back', d: 'M93,134 C94,152 93,170 91,190 L99,192 L99,136 Z' },
  { m: 'triceps', d: 'M42,124 C39,136 38,148 39,160 C43,164 48,164 51,160 C53,148 55,136 57,122 C52,126 46,127 42,124 Z' },
  { m: 'forearms', d: FOREARM },
  { m: 'abductors', d: 'M72,180 C68,186 66,194 66,202 C74,197 84,194 94,194 C88,186 80,181 72,180 Z' },
  { m: 'glutes', d: 'M68,204 C64,214 64,226 68,236 C76,244 90,246 99,240 L99,198 C90,197 78,198 68,204 Z' },
  { m: 'hamstrings', d: 'M66,243 C64,256 64,270 68,284 C72,288 76,288 80,284 C82,270 82,256 80,246 C75,247 70,246 66,243 Z' },
  { m: 'hamstrings', d: 'M82,247 C84,258 85,272 84,286 C88,290 92,290 94,286 C96,272 96,258 95,246 C90,248 86,248 82,247 Z' },
  { m: 'calves', d: 'M65,300 C60,312 60,328 66,342 C72,350 80,352 84,348 C83,332 81,312 79,300 C74,297 69,297 65,300 Z' },
  { m: 'calves', d: 'M81,300 C83,314 85,332 86,350 C90,354 94,348 95,340 C96,324 96,310 94,300 C90,297 85,297 81,300 Z' },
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
      <svg viewBox="0 0 200 410" aria-hidden="true" focusable="false">
        <ellipse className="mm-base" cx="100" cy="31" rx="16" ry="21" />
        <path className="mm-base" d={SILHOUETTE} />
        <path className="mm-base" d={SILHOUETTE} transform={MIRROR} />
        {/* Fill again without a stroke so the two halves join with no seam down the middle. */}
        <path className="mm-fill" d={SILHOUETTE} />
        <path className="mm-fill" d={SILHOUETTE} transform={MIRROR} />
        {half(false)}
        {half(true)}
        {abs && [148, 164, 180].map((y) => <line key={y} className="mm-line" x1="86" x2="114" y1={y} y2={y} />)}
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
