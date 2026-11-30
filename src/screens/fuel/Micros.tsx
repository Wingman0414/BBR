import { useState } from 'react';
import type { Profile } from '../../data/db';
import { microAmount, microDay, referenceIntakes, SODIUM_LIMIT_MG } from '../../domain/micros';
import type { Nutrients } from '../../domain/nutrition';
import { Estimate } from '../../components/Estimate';
import { PillIcon } from '../../components/Icons';

/** FD-11 Vitamins and minerals for the day, against adult reference intakes. */
export function MicrosCard({ entries, profile }: { entries: Nutrients[]; profile: Profile | null | undefined }) {
  const [open, setOpen] = useState(false);
  const age = profile?.birthYear ? new Date().getFullYear() - profile.birthYear : null;
  const sex = profile?.sex ?? 'unspecified';
  const day = microDay(entries, referenceIntakes(sex, age));
  const sodium = entries.reduce((a, n) => a + (n.sodiumMg ?? 0), 0);
  const sodiumKnown = entries.some((n) => n.sodiumMg !== undefined);
  const met = day.rows.filter((r) => r.share >= 1).length;

  return (
    <section className="card stack micro-card tint-violet" aria-labelledby="d-micro">
      <div className="meal-head">
        <span className="meal-ico"><PillIcon /></span>
        <div className="spacer meal-title">
          <h3 id="d-micro">Vitamins and minerals</h3>
          <span className="small muted">{day.rows.some((r) => r.known > 0) ? `${met} of ${day.rows.length} daily amounts reached` : 'Micronutrients for the day'}</span>
        </div>
        <button type="button" className="meal-add" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Hide' : 'Show'}
        </button>
      </div>
      {day.entries === 0 ? (
        <p className="small muted">Log food to see vitamins and minerals for the day.</p>
      ) : day.withAny === 0 ? (
        <p className="small muted">None of today's foods have vitamin or mineral data yet. Foods from the USDA list, many barcode foods, and foods you enter with label values add it.</p>
      ) : (
        <p className="small muted">
          {met} of {day.rows.length} at the reference amount · vitamin and mineral data for {day.withAny} of {day.entries} {day.entries === 1 ? 'food' : 'foods'}
        </p>
      )}
      {open && day.entries > 0 && (
        <>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="xsmall muted spacer">Compared with adult reference intakes. Foods without data count as 0, so real totals may be higher.</span>
            <Estimate
              method={[
                'Totals add up the values stored with each food you logged. USDA and label values are averages, and foods without data count as 0.',
                `References are U.S. Dietary Reference Intakes for adults (RDA, or AI where marked), via the NIH Office of Dietary Supplements, for ${sex === 'unspecified' ? 'sex not given (the higher of the male and female values)' : sex === 'male' ? 'men' : 'women'}${age ? `, age ${age}` : ''}.`,
                'They are population references for healthy adults, not personal requirements, and differ in pregnancy and breastfeeding.',
                'A low day is normal; intake averages out over days. This is not a test for deficiency. A health professional can check if you are concerned.',
              ]}
            />
          </div>
          <ul className="micro-list" aria-label="Vitamins and minerals">
            {day.rows.map((r) => (
              <li key={r.key} className="macro">
                <div className="row small">
                  <span className="spacer">
                    {r.label}
                    {r.ref.kind === 'AI' ? <span className="xsmall muted"> (AI)</span> : null}
                  </span>
                  <span className="tabular">
                    {r.known === 0 ? <span className="muted">no data</span> : `${microAmount(r.total)} / ${microAmount(r.ref.amount)} ${r.unit} · ${Math.round(r.share * 100)}%`}
                  </span>
                </div>
                <div className="bar" role="progressbar" aria-label={r.label} aria-valuemin={0} aria-valuemax={r.ref.amount} aria-valuenow={r.total}>
                  <span style={{ width: `${Math.min(100, r.share * 100)}%` }} />
                </div>
              </li>
            ))}
            <li className="macro">
              <div className="row small">
                <span className="spacer">Sodium <span className="xsmall muted">(limit)</span></span>
                <span className="tabular">
                  {sodiumKnown ? `${Math.round(sodium).toLocaleString('en-US')} mg · ${sodium <= SODIUM_LIMIT_MG ? 'under' : 'over'} ${SODIUM_LIMIT_MG.toLocaleString('en-US')} mg` : <span className="muted">no data</span>}
                </span>
              </div>
            </li>
          </ul>
        </>
      )}
    </section>
  );
}
