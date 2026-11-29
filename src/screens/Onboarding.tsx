import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Profile, Equipment, Experience } from '../data/db';
import { addWeight, saveProfile } from '../data/repo';
import { useProfile } from '../data/hooks';
import { ageFromBirthYear } from '../domain/dates';
import { combineGoals, estimateTargets, SAFETY, type Activity, type Goal, type MacroTargets, type Sex } from '../domain/targets';
import { cmToIn, formatVolume, inToCm, kgToWeightInput, round, weightInputToKg, type UnitSystem } from '../domain/units';
import { Estimate } from '../components/Estimate';

export type ProfileDraft = Omit<Profile, 'id' | 'updatedAt'>;

export function defaultProfile(): ProfileDraft {
  return {
    units: 'metric',
    sex: 'unspecified',
    birthYear: null,
    heightCm: null,
    goal: 'maintain',
    goals: ['maintain'],
    pacePctPerWeek: 0.5,
    activity: 'moderate',
    experience: 'some',
    trainingDaysPerWeek: 4,
    equipment: 'commercial',
    limitations: '',
    dietStyle: 'No preference',
    exclusions: '',
    targets: null,
    onboardingComplete: false,
  };
}

const STEPS = ['About you', 'Goal', 'Training', 'Nutrition', 'Targets'] as const;

function Choice<T extends string | number>({ name, value, current, onChange, title, sub }: { name: string; value: T; current: T; onChange: (v: T) => void; title: string; sub?: string }) {
  return (
    <label className="choice">
      <input type="radio" name={name} checked={current === value} onChange={() => onChange(value)} />
      <span>{title}</span>
      {sub && <span className="sub">{sub}</span>}
    </label>
  );
}

function Group({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="choice-group">
      <legend className="field" style={{ fontWeight: 600, fontSize: '0.875rem', marginBottom: 6 }}>{legend}</legend>
      {hint && <p className="small muted">{hint}</p>}
      <div className="choice-list">{children}</div>
    </fieldset>
  );
}

const GOALS: { value: Goal; title: string; sub: string }[] = [
  { value: 'lose', title: 'Lose fat', sub: 'Steady, at a safe pace' },
  { value: 'maintain', title: 'Maintain', sub: 'Keep weight stable' },
  { value: 'gain', title: 'Build muscle', sub: 'Slow, lean gain' },
  { value: 'recomp', title: 'Recomposition', sub: 'Same weight, more muscle' },
  { value: 'performance', title: 'Performance', sub: 'Fuel training first' },
];

const ACTIVITIES: { value: Activity; title: string; sub: string }[] = [
  { value: 'sedentary', title: 'Mostly sitting', sub: 'Desk job, little walking' },
  { value: 'light', title: 'Lightly active', sub: 'Some walking most days' },
  { value: 'moderate', title: 'Active', sub: 'On your feet or training often' },
  { value: 'very', title: 'Very active', sub: 'Physical job or hard daily training' },
];

/** AC-03 to AC-07: first-run setup. Every field can be changed later in Settings. */
export function Onboarding() {
  const navigate = useNavigate();
  const existing = useProfile();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [weightText, setWeightText] = useState('');
  const [heightText, setHeightText] = useState({ cm: '', ft: '', in: '' });
  const [birthText, setBirthText] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [edited, setEdited] = useState<{ kcal: string; protein: string } | null>(null);

  // Start from the saved profile when re-running setup.
  const p: ProfileDraft = draft ?? (existing ? { ...existing } : defaultProfile());
  const set = (patch: Partial<ProfileDraft>) => setDraft({ ...p, ...patch });
  const units: UnitSystem = p.units;
  const goals: Goal[] = p.goals ?? [p.goal];
  const energyGoal = combineGoals(goals).energyGoal;
  const toggleGoal = (g: Goal) => {
    let next: Goal[];
    if (g === 'maintain') next = ['maintain'];
    else {
      next = (goals.includes(g) ? goals.filter((x) => x !== g) : [...goals, g]).filter((x) => x !== 'maintain');
      if (next.length === 0) next = ['maintain'];
    }
    set({ goals: next, goal: combineGoals(next).energyGoal });
  };
  const goalsKey = goals.join(',');

  const weightKg = useMemo(() => {
    const v = Number(weightText.replace(',', '.'));
    return weightText && Number.isFinite(v) ? weightInputToKg(v, units) : null;
  }, [weightText, units]);

  const heightCm = useMemo(() => {
    if (units === 'metric') {
      const v = Number(heightText.cm);
      return heightText.cm && Number.isFinite(v) ? v : p.heightCm;
    }
    const ft = Number(heightText.ft || 0);
    const inches = Number(heightText.in || 0);
    return heightText.ft || heightText.in ? inToCm(ft * 12 + inches) : p.heightCm;
  }, [heightText, units, p.heightCm]);

  const birthYear = birthText ? Number(birthText) : p.birthYear;

  const estimate = useMemo(() => {
    if (!weightKg || !heightCm || !birthYear) return null;
    return estimateTargets({
      sex: p.sex,
      age: ageFromBirthYear(birthYear),
      heightCm,
      weightKg,
      activity: p.activity,
      goals: goalsKey.split(',') as Goal[],
      pacePctPerWeek: p.pacePctPerWeek,
      trainingDaysPerWeek: p.trainingDaysPerWeek,
    });
  }, [weightKg, heightCm, birthYear, p.sex, p.activity, goalsKey, p.pacePctPerWeek, p.trainingDaysPerWeek]);

  const validateAbout = () => {
    const e: Record<string, string> = {};
    const year = new Date().getFullYear();
    if (!birthYear || birthYear < year - 100 || birthYear > year - 13) e.birth = `Enter a year between ${year - 100} and ${year - 13}.`;
    if (!heightCm || heightCm < 120 || heightCm > 230) e.height = units === 'metric' ? 'Enter a height between 120 and 230 cm.' : 'Enter a height between 3 ft 11 in and 7 ft 6 in.';
    if (!weightKg || weightKg < 30 || weightKg > 300) e.weight = units === 'metric' ? 'Enter a weight between 30 and 300 kg.' : 'Enter a weight between 66 and 660 lb.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (step === 0 && !validateAbout()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo?.(0, 0);
  };

  const finish = async () => {
    if (!estimate || !weightKg) return;
    let { trainingDay, restDay } = estimate;
    if (edited) {
      const kcal = Number(edited.kcal);
      const protein = Number(edited.protein);
      const scale = (m: MacroTargets): MacroTargets => {
        const delta = m.kcal - estimate.average.kcal;
        const k = Math.max(SAFETY.kcalFloor, Math.round(kcal + delta));
        const fatG = Math.round((k * 0.25) / 9);
        const carbsG = Math.max(0, Math.round((k - protein * 4 - fatG * 9) / 4));
        return { kcal: k, proteinG: protein, fatG, carbsG, fiberG: Math.round((k / 1000) * 14) };
      };
      trainingDay = scale(trainingDay);
      restDay = scale(restDay);
    }
    await saveProfile(
      {
        ...p,
        birthYear,
        heightCm: heightCm ? round(heightCm, 1) : null,
        targets: { trainingDay, restDay, waterMl: estimate.waterMl },
        onboardingComplete: true,
      },
      edited ? 'Set up, edited by you' : 'Set up, estimate accepted',
    );
    await addWeight(weightKg);
    navigate('/home', { replace: true, state: { setupDone: true } });
  };

  const unitLabel = units === 'metric' ? 'kg' : 'lb';

  return (
    <div className="onboarding" style={{ maxWidth: 640, margin: '0 auto', padding: '24px 16px 48px' }}>
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="small muted">
          Step {step + 1} of {STEPS.length}
        </span>
        <span className="spacer" />
        <button type="button" className="btn btn-ghost" onClick={() => navigate(existing ? '/home' : '/welcome')}>
          {existing ? 'Cancel' : 'Back to start'}
        </button>
      </div>
      <div className="bar" aria-hidden="true" style={{ marginBottom: 24 }}>
        <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      <h1 style={{ marginBottom: 20 }}>{STEPS[step]}</h1>

      <form
        className="stack"
        style={{ gap: 24 }}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step < STEPS.length - 1) next();
          else void finish();
        }}
      >
        {step === 0 && (
          <>
            <Group legend="Units">
              <Choice name="units" value="metric" current={units} onChange={(v) => { set({ units: v }); setWeightText(''); }} title="Metric" sub="kg, cm, ml" />
              <Choice name="units" value="imperial" current={units} onChange={(v) => { set({ units: v }); setWeightText(''); }} title="Imperial" sub="lb, ft and in, fl oz" />
            </Group>
            <div className="field">
              <label htmlFor="ob-birth">Birth year</label>
              <input id="ob-birth" className="input" inputMode="numeric" value={birthText || (p.birthYear ?? '')} onChange={(e) => setBirthText(e.target.value)} aria-invalid={!!errors.birth} aria-describedby="ob-birth-hint" />
              <span id="ob-birth-hint" className="hint">{errors.birth ?? 'Used only to estimate energy needs.'}</span>
            </div>
            {units === 'metric' ? (
              <div className="field">
                <label htmlFor="ob-height">Height</label>
                <div className="input-unit">
                  <input id="ob-height" className="input" inputMode="decimal" value={heightText.cm || (p.heightCm ? round(p.heightCm) : '')} onChange={(e) => setHeightText({ ...heightText, cm: e.target.value })} aria-invalid={!!errors.height} aria-describedby="ob-height-hint" />
                  <span>cm</span>
                </div>
                {errors.height && <span id="ob-height-hint" className="hint">{errors.height}</span>}
              </div>
            ) : (
              <fieldset className="choice-group">
                <legend style={{ fontWeight: 600, fontSize: '0.875rem' }}>Height</legend>
                <div className="row">
                  <div className="input-unit"><input aria-label="Feet" className="input" inputMode="numeric" value={heightText.ft || (p.heightCm ? Math.floor(Math.round(cmToIn(p.heightCm)) / 12) : '')} onChange={(e) => setHeightText({ ...heightText, ft: e.target.value })} /><span>ft</span></div>
                  <div className="input-unit"><input aria-label="Inches" className="input" inputMode="numeric" value={heightText.in || (p.heightCm ? Math.round(cmToIn(p.heightCm)) % 12 : '')} onChange={(e) => setHeightText({ ...heightText, in: e.target.value })} /><span>in</span></div>
                </div>
                {errors.height && <span className="hint">{errors.height}</span>}
              </fieldset>
            )}
            <div className="field">
              <label htmlFor="ob-weight">Current weight</label>
              <div className="input-unit">
                <input id="ob-weight" className="input" inputMode="decimal" value={weightText} placeholder={weightKg ? String(kgToWeightInput(weightKg, units)) : ''} onChange={(e) => setWeightText(e.target.value)} aria-invalid={!!errors.weight} aria-describedby="ob-weight-hint" />
                <span>{unitLabel}</span>
              </div>
              {errors.weight && <span id="ob-weight-hint" className="hint">{errors.weight}</span>}
            </div>
            <Group legend="Sex for energy estimates (optional)" hint="Changes the estimate by about 160 kcal. Choose not to say and the midpoint is used.">
              {(['male', 'female', 'unspecified'] as Sex[]).map((s) => (
                <Choice key={s} name="sex" value={s} current={p.sex} onChange={(v) => set({ sex: v })} title={s === 'unspecified' ? 'Prefer not to say' : s === 'male' ? 'Male' : 'Female'} />
              ))}
            </Group>
          </>
        )}

        {step === 1 && (
          <>
            <Group legend="Goals" hint="Pick all that apply.">
              {GOALS.map((g) => (
                <label key={g.value} className="choice">
                  <input type="checkbox" name="goals" checked={goals.includes(g.value)} onChange={() => toggleGoal(g.value)} />
                  <span>{g.title}</span>
                  <span className="sub">{g.sub}</span>
                </label>
              ))}
            </Group>
            {combineGoals(goals).note && <p className="small muted">{combineGoals(goals).note}</p>}
            {(energyGoal === 'lose' || energyGoal === 'gain') && (
              <Group legend={energyGoal === 'lose' ? 'Pace of loss' : 'Pace of gain'} hint={`Safe range only: up to ${energyGoal === 'lose' ? SAFETY.maxLossPctPerWeek : SAFETY.maxGainPctPerWeek}% of body weight a week.`}>
                {(energyGoal === 'lose' ? [0.25, 0.5, 0.75, 1] : [0.25, 0.5]).map((pace) => (
                  <Choice key={pace} name="pace" value={pace} current={p.pacePctPerWeek} onChange={(v) => set({ pacePctPerWeek: v })} title={`${pace}% a week`} sub={weightKg ? `about ${kgToWeightInput((weightKg * pace) / 100, units)} ${unitLabel}` : undefined} />
                ))}
              </Group>
            )}
            <Group legend="Daily activity outside workouts">
              {ACTIVITIES.map((a) => (
                <Choice key={a.value} name="activity" value={a.value} current={p.activity} onChange={(v) => set({ activity: v })} title={a.title} sub={a.sub} />
              ))}
            </Group>
          </>
        )}

        {step === 2 && (
          <>
            <Group legend="Training experience">
              {([['new', 'New', 'Under 6 months'], ['some', 'Some', '6 months to 2 years'], ['experienced', 'Experienced', 'Over 2 years']] as [Experience, string, string][]).map(([v, t, s]) => (
                <Choice key={v} name="exp" value={v} current={p.experience} onChange={(x) => set({ experience: x })} title={t} sub={s} />
              ))}
            </Group>
            <Group legend="Training days per week">
              {[2, 3, 4, 5, 6].map((d) => (
                <Choice key={d} name="days" value={d} current={p.trainingDaysPerWeek} onChange={(v) => set({ trainingDaysPerWeek: v })} title={`${d} days`} />
              ))}
            </Group>
            <Group legend="Where you train">
              {([['commercial', 'Commercial gym', 'Full equipment'], ['home', 'Home gym', 'Rack, barbell, dumbbells'], ['minimal', 'Minimal', 'Bodyweight and bands']] as [Equipment, string, string][]).map(([v, t, s]) => (
                <Choice key={v} name="equip" value={v} current={p.equipment} onChange={(x) => set({ equipment: x })} title={t} sub={s} />
              ))}
            </Group>
            <div className="field">
              <label htmlFor="ob-limits">Injuries or movements to avoid (optional)</label>
              <textarea id="ob-limits" className="input" value={p.limitations} onChange={(e) => set({ limitations: e.target.value })} aria-describedby="ob-limits-hint" />
              <span id="ob-limits-hint" className="hint">Used to suggest alternatives. BBR does not diagnose; for pain, see a professional.</span>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="field">
              <label htmlFor="ob-diet">Eating style</label>
              <select id="ob-diet" className="input" value={p.dietStyle} onChange={(e) => set({ dietStyle: e.target.value })}>
                {['No preference', 'Vegetarian', 'Vegan', 'Pescatarian', 'Halal', 'Kosher', 'Lower carb'].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ob-excl">Allergies and foods to exclude (optional)</label>
              <textarea id="ob-excl" className="input" value={p.exclusions} onChange={(e) => set({ exclusions: e.target.value })} placeholder="For example: peanuts, shellfish" />
            </div>
          </>
        )}

        {step === 4 && estimate && (
          <div className="stack" style={{ gap: 16 }}>
            <div className="card stack">
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <span className="card-label">Daily calories, weekly average</span>
                <span className="spacer" />
                <Estimate method={estimate.method} label="Estimate · how?" />
              </div>
              <div className="row" style={{ alignItems: 'baseline' }}>
                <span className="big-number">{estimate.average.kcal.toLocaleString('en-US')}</span>
                <span className="muted">kcal</span>
              </div>
              <p className="small muted">
                Training days {estimate.trainingDay.kcal.toLocaleString('en-US')} kcal · rest days {estimate.restDay.kcal.toLocaleString('en-US')} kcal · maintenance about {estimate.maintenance.toLocaleString('en-US')} kcal
              </p>
              <dl className="macro-dl" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, margin: 0 }}>
                {([['Protein', estimate.average.proteinG], ['Carbs', estimate.average.carbsG], ['Fat', estimate.average.fatG], ['Fiber', estimate.average.fiberG]] as const).map(([k, v]) => (
                  <div key={k}>
                    <dt className="xsmall muted">{k}</dt>
                    <dd className="tabular" style={{ margin: 0, fontWeight: 600 }}>{v} g</dd>
                  </div>
                ))}
              </dl>
              <p className="small muted">Water about {units === 'metric' ? `${(estimate.waterMl / 1000).toFixed(2).replace(/0$/, '')} L` : formatVolume(estimate.waterMl, units)} a day.</p>
            </div>
            {estimate.warnings.map((w) => (
              <div key={w} className="notice" role="note"><strong>Note</strong><span>{w}</span></div>
            ))}
            {edited ? (
              <div className="card stack">
                <div className="field">
                  <label htmlFor="ob-kcal">Your daily calories (weekly average)</label>
                  <input id="ob-kcal" className="input" inputMode="numeric" value={edited.kcal} onChange={(e) => setEdited({ ...edited, kcal: e.target.value })} />
                  {Number(edited.kcal) < SAFETY.kcalFloor && <span className="hint" style={{ color: 'var(--warning)' }}>Below {SAFETY.kcalFloor} kcal is not supported; it will be saved as {SAFETY.kcalFloor}.</span>}
                </div>
                <div className="field">
                  <label htmlFor="ob-protein">Your daily protein</label>
                  <div className="input-unit"><input id="ob-protein" className="input" inputMode="numeric" value={edited.protein} onChange={(e) => setEdited({ ...edited, protein: e.target.value })} /><span>g</span></div>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={() => setEdited({ kcal: String(estimate.average.kcal), protein: String(estimate.average.proteinG) })}>
                Edit these targets
              </button>
            )}
          </div>
        )}

        <div className="row" style={{ marginTop: 8 }}>
          {step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setStep((s) => s - 1)}>
              Back
            </button>
          )}
          <button type="submit" className="btn spacer">
            {step < STEPS.length - 1 ? 'Continue' : 'Confirm targets'}
          </button>
        </div>
      </form>
    </div>
  );
}
