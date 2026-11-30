import { Link } from 'react-router-dom';
import { CardIcon } from '../../components/CardIcon';
import { FuelIcon } from '../../components/Icons';
import { Ring } from '../../components/Ring';
import { MacroRow } from './Diary';
import './fuel.css';
import { useDayType, useDiary, useProfile } from '../../data/hooks';
import { localDay } from '../../domain/dates';
import { dayType, sumNutrients } from '../../domain/nutrition';
import { MIN_KCAL_LEFT } from '../../domain/mealFinder';

/** Home card: today's calories and protein against the day's target. */
export function FuelCard() {
  const day = localDay();
  const profile = useProfile();
  const entries = useDiary(day);
  const dt = useDayType(day);
  const targets = profile?.targets;
  if (!entries || !dt) return <section className="card" aria-label="Fuel" />;
  const type = dayType(dt.override, dt.training);
  const t = targets ? (type === 'training' ? targets.trainingDay : targets.restDay) : undefined;
  const total = sumNutrients(entries.map((e) => e.nutrients));
  const left = t ? t.kcal - Math.round(total.kcal) : 0;
  return (
    <section className="card stack" aria-labelledby="h-fuel">
      <div className="row">
        <CardIcon Icon={FuelIcon} tint="amber" />
        <span className="card-label spacer" id="h-fuel">Fuel · {type === 'training' ? 'training day' : 'rest day'}</span>
        {t && left >= MIN_KCAL_LEFT && <Link to="/fuel/fits" className="small">What fits?</Link>}
        <Link to="/fuel" className="small">Diary</Link>
      </div>
      {!dt.override && !dt.hasWorkout && dt.planned && <p className="xsmall muted" style={{ marginTop: -8 }}>Training-day target from your weekly plan ({dt.planned})</p>}
      {t ? (
        <>
          <div className="ring-split">
            <Ring value={total.kcal} max={t.kcal} label="Calories today">
              <b>{Math.abs(left).toLocaleString('en-US')}</b>
              <small>kcal {left >= 0 ? 'left' : 'over'} of<br />{t.kcal.toLocaleString('en-US')}</small>
            </Ring>
            <div className="macro-grid">
              <MacroRow label="Protein" value={total.proteinG} target={t.proteinG} />
              <MacroRow label="Carbs" value={total.carbsG} target={t.carbsG} />
              <MacroRow label="Fat" value={total.fatG} target={t.fatG} />
            </div>
          </div>
        </>
      ) : (
        <p className="small muted">{Math.round(total.kcal)} kcal logged today. Set targets to see what's left.</p>
      )}
      <Link to={`/fuel/add?meal=${mealNow()}`} className="btn btn-soft btn-block">+ Log food</Link>
    </section>
  );
}

/** A sensible default meal for the time of day. */
export function mealNow(d = new Date()): 'breakfast' | 'lunch' | 'dinner' | 'snacks' {
  const h = d.getHours();
  return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snacks';
}
