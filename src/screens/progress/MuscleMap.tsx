import bodyMap from '../../assets/body-map.webp';
import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Exercise } from '../../domain/exercises';
import type { WorkoutLike } from '../../domain/training';
import { MAP_MUSCLES, SHADE_LABEL, muscleSets, shadeLevel, type MapMuscle } from '../../domain/muscleBalance';

interface Region {
  m: MapMuscle;
  /** Points for the figure's left half, as x,y pairs in image pixels; mirrored for the other side. */
  pts: number[];
}

/**
 * Base art: alex's own image, made with ChatGPT (OpenAI's terms assign the output to the user).
 * Regions are traced over it in its 1303 × 1207 pixel space; FRONT_X and BACK_X are each figure's centre line.
 */
const W = 1303;
const H = 1207;
const FRONT_X = 352;
const BACK_X = 971;

const FRONT: Region[] = [
  { m: 'neck', pts: [325, 128, 352, 128, 352, 190, 336, 185, 322, 160] },
  { m: 'upper back', pts: [318, 170, 332, 183, 300, 195, 262, 201, 285, 185] },
  { m: 'shoulders', pts: [253, 195, 236, 200, 210, 220, 199, 250, 203, 285, 222, 305, 240, 300, 247, 270, 250, 230] },
  { m: 'chest', pts: [255, 205, 300, 200, 352, 205, 352, 297, 320, 305, 287, 307, 262, 295, 250, 270, 250, 230] },
  { m: 'biceps', pts: [205, 290, 240, 297, 246, 330, 234, 372, 212, 395, 186, 390, 180, 352, 190, 312] },
  { m: 'forearms', pts: [180, 402, 220, 400, 225, 430, 207, 480, 186, 528, 160, 543, 148, 520, 150, 470, 165, 430] },
  { m: 'core', pts: [312, 308, 352, 304, 352, 462, 330, 458, 314, 440, 308, 380] },
  { m: 'core', pts: [256, 302, 300, 311, 305, 400, 300, 458, 276, 455, 263, 420, 258, 360] },
  { m: 'abductors', pts: [252, 466, 268, 478, 259, 530, 245, 558, 238, 520, 243, 485] },
  { m: 'quads', pts: [262, 490, 300, 530, 326, 575, 330, 640, 322, 720, 310, 755, 285, 765, 258, 760, 240, 730, 229, 670, 229, 610, 237, 545] },
  { m: 'adductors', pts: [330, 580, 344, 588, 340, 640, 330, 690, 323, 660, 326, 612] },
  { m: 'calves', pts: [232, 800, 248, 810, 250, 870, 242, 930, 228, 920, 220, 880, 222, 830] },
  { m: 'calves', pts: [300, 820, 310, 850, 306, 910, 296, 930, 292, 880, 294, 840] },
];

const BACK: Region[] = [
  { m: 'upper back', pts: [935, 155, 971, 150, 971, 380, 945, 320, 920, 262, 895, 226, 866, 200, 905, 180] },
  { m: 'shoulders', pts: [865, 198, 830, 205, 806, 225, 800, 260, 810, 290, 830, 300, 855, 276, 880, 246, 890, 220] },
  { m: 'upper back', pts: [860, 266, 900, 251, 925, 266, 930, 295, 905, 315, 875, 310, 858, 290] },
  { m: 'lats', pts: [868, 306, 905, 318, 935, 302, 948, 345, 950, 400, 945, 450, 935, 462, 910, 450, 893, 420, 880, 370, 870, 330] },
  { m: 'lower back', pts: [952, 362, 971, 362, 971, 478, 941, 472, 946, 440, 950, 400] },
  { m: 'triceps', pts: [810, 290, 845, 300, 862, 320, 858, 360, 845, 395, 820, 405, 800, 390, 793, 350, 797, 315] },
  { m: 'forearms', pts: [785, 407, 825, 410, 830, 440, 815, 490, 795, 540, 770, 555, 755, 530, 760, 470, 772, 430] },
  { m: 'abductors', pts: [885, 440, 905, 455, 905, 485, 885, 500, 875, 480, 877, 455] },
  { m: 'glutes', pts: [895, 492, 935, 487, 962, 500, 970, 530, 968, 580, 950, 605, 915, 610, 890, 595, 878, 560, 882, 515] },
  { m: 'hamstrings', pts: [860, 614, 900, 620, 955, 612, 965, 640, 960, 700, 950, 760, 935, 795, 900, 800, 880, 780, 868, 740, 858, 680, 855, 640] },
  { m: 'calves', pts: [870, 815, 895, 820, 902, 870, 900, 945, 885, 950, 855, 935, 843, 895, 848, 850] },
  { m: 'calves', pts: [905, 815, 935, 825, 950, 860, 955, 915, 945, 960, 920, 965, 905, 945, 902, 880] },
];

const pointsOf = (pts: number[], mirrorAt?: number) => {
  const out: string[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(`${mirrorAt === undefined ? pts[i] : 2 * mirrorAt - pts[i]!},${pts[i + 1]}`);
  return out.join(' ');
};

const cap = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Regions({ regions, centre, sets, helpers }: { regions: Region[]; centre: number; sets: Record<MapMuscle, number>; helpers?: Set<MapMuscle> }) {
  return (
    <>
      {regions.flatMap((g, i) =>
        [undefined, centre].map((mirror) => (
          <polygon key={`${i}-${mirror ?? 'l'}`} className={`mm-region ${helpers?.has(g.m) ? 'mm-help' : `mm-l${shadeLevel(sets[g.m])}`}`} data-muscle={g.m} points={pointsOf(g.pts, mirror)}>
            <title>{helpers?.has(g.m) ? `${cap(g.m)}: helper only` : `${cap(g.m)}: ${fmt(sets[g.m])} sets`}</title>
          </polygon>
        )),
      )}
    </>
  );
}

function Body({ sets, helpers }: { sets: Record<MapMuscle, number>; helpers?: Set<MapMuscle> }) {
  const filterId = `mm-soft${useId().replace(/:/g, '')}`;
  return (
    <figure className="mm-figure">
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
        <defs>
          <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <image href={bodyMap} x="0" y="0" width={W} height={H} />
        <g className="mm-overlay" filter={`url(#${filterId})`}>
          <Regions regions={FRONT} centre={FRONT_X} sets={sets} helpers={helpers} />
          <Regions regions={BACK} centre={BACK_X} sets={sets} helpers={helpers} />
        </g>
      </svg>
      <figcaption className="mm-captions xsmall muted"><span>Front</span><span>Back</span></figcaption>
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
      <Body sets={sets} />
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

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Home card: the muscle map for one day, picked from the last 7 days. */
export function DayMuscles({ workouts, exercises, today = new Date() }: { workouts: WorkoutLike[]; exercises: Map<string, Exercise>; today?: Date }) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(startOfDay(today), i - 6)), [today]);
  const [picked, setPicked] = useState(6);
  const day = days[picked]!;
  const start = day.getTime();
  const end = addDays(day, 1).getTime();
  // The day view shades only muscles you trained directly; helper muscles get a faint tint and are named apart.
  const direct = useMemo(() => muscleSets(workouts, exercises, start, end, 0), [workouts, exercises, start, end]);
  const all = useMemo(() => muscleSets(workouts, exercises, start, end), [workouts, exercises, start, end]);
  const trained = MAP_MUSCLES.filter((m) => direct[m] > 0).sort((a, b) => direct[b] - direct[a]);
  const helpers = useMemo(() => new Set(MAP_MUSCLES.filter((m) => direct[m] === 0 && all[m] > 0)), [direct, all]);
  const trainedOn = (d: Date) => workouts.some((w) => w.finishedAt !== undefined && w.startedAt >= d.getTime() && w.startedAt < addDays(d, 1).getTime());
  const realToday = startOfDay(new Date()).getTime();
  const dayName = start === realToday ? 'Today' : start === addDays(new Date(realToday), -1).getTime() ? 'Yesterday' : day.toLocaleDateString('en-US', { weekday: 'long' });
  return (
    <section className="card stack" aria-labelledby="dm-title">
      <div className="card-head"><DayBadge /><span className="card-label" id="dm-title">Muscles worked</span></div>
      <div className="dm-days" role="group" aria-label="Pick a day">
        {days.map((d, i) => {
          const done = trainedOn(d);
          return (
            <button
              key={d.toISOString()}
              type="button"
              aria-pressed={i === picked}
              aria-label={`${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}${done ? ', trained' : ''}`}
              onClick={() => setPicked(i)}
            >
              {d.toLocaleDateString('en-US', { weekday: 'narrow' })}
              <b className="num">{d.getDate()}</b>
              <i aria-hidden="true" className={done ? 'dm-dot on' : 'dm-dot'} />
            </button>
          );
        })}
      </div>
      <Body sets={direct} helpers={helpers} />
      {trained.length ? (
        <p className="small" role="status">
          <b>{dayName}:</b> {trained.map((m) => `${cap(m)} ${fmt(direct[m])}`).join(' · ')} <span className="muted">sets</span>
          {helpers.size > 0 && <span className="muted"><br />Helped: {[...helpers].join(', ')} (faint, not counted as sets)</span>}
        </p>
      ) : (
        <p className="small muted" role="status">{dayName}: no workout logged.</p>
      )}
      <Link className="small" to="/progress?view=strength">See your 7-day balance</Link>
    </section>
  );
}

/**
 * A small picture of the body zoomed on the muscles an exercise works (v0.8n workout cards).
 * The main muscle glows orange, helpers a softer orange. Same base art and regions as the balance map.
 */
export function ExerciseThumb({ exercise, size = 72 }: { exercise?: Pick<Exercise, 'primary' | 'secondary'>; size?: number }) {
  const filterId = `et-soft${useId().replace(/:/g, '')}`;
  const toMap = (m: string): MapMuscle[] => (m === 'back' ? ['lats', 'upper back', 'lower back'] : (MAP_MUSCLES as string[]).includes(m) ? [m as MapMuscle] : []);
  const primary = exercise ? toMap(exercise.primary) : [];
  const secondary = exercise ? exercise.secondary.flatMap(toMap).filter((m) => !primary.includes(m)) : [];
  const frontHit = FRONT.some((r) => primary.includes(r.m));
  const backHit = BACK.some((r) => primary.includes(r.m));
  const useBack = backHit && !frontHit;
  const regions = useBack ? BACK : FRONT;
  const centre = useBack ? BACK_X : FRONT_X;
  const hits = regions.filter((r) => primary.includes(r.m));
  // Frame the main muscle (both sides), or the whole upper body when nothing is drawn.
  let x0 = centre - 200, x1 = centre + 200, y0 = 120, y1 = 520;
  if (hits.length) {
    const xs: number[] = [], ys: number[] = [];
    for (const r of hits) for (let i = 0; i < r.pts.length; i += 2) { xs.push(r.pts[i]!, 2 * centre - r.pts[i]!); ys.push(r.pts[i + 1]!); }
    x0 = Math.min(...xs); x1 = Math.max(...xs); y0 = Math.min(...ys); y1 = Math.max(...ys);
  }
  const side = Math.max(x1 - x0, y1 - y0, 300) * 1.25;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const vb = `${Math.round(cx - side / 2)} ${Math.round(cy - side / 2)} ${Math.round(side)} ${Math.round(side)}`;
  const shade = (m: MapMuscle) => (primary.includes(m) ? 'et-main' : secondary.includes(m) ? 'et-help' : null);
  return (
    <svg className="ex-thumb" viewBox={vb} width={size} height={size} aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <image href={bodyMap} x="0" y="0" width={W} height={H} className="et-base" />
      <g filter={`url(#${filterId})`}>
        {regions.flatMap((g, i) => {
          const cls = shade(g.m);
          return cls ? [undefined, centre].map((mirror) => <polygon key={`${i}-${mirror ?? 'l'}`} className={cls} points={pointsOf(g.pts, mirror)} />) : [];
        })}
      </g>
    </svg>
  );
}

/** Muscles worked badge (v0.8w): a close crop of the front figure's upper body from the same body map. */
export function DayBadge() {
  const side = 300;
  const vb = `${FRONT_X - side / 2} 205 ${side} ${side}`;
  return (
    <span className="card-ico day-badge" aria-hidden="true">
      <svg viewBox={vb} preserveAspectRatio="xMidYMid slice" focusable="false">
        <image href={bodyMap} x="0" y="0" width={W} height={H} className="db-base" />
      </svg>
    </span>
  );
}
