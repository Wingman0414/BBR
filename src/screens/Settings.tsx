import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useProfile, useSettings } from '../data/hooks';
import { deleteAllData, exportAll, saveProfile, setWaterGoal, updateSettings } from '../data/repo';
import { GALLON_ML, waterGoal, waterGoalProblem } from '../domain/water';
import { formatVolume, ML_PER_FL_OZ } from '../domain/units';
import { CloudSync } from './settings/CloudSync';
import { CsvExport } from './settings/CsvExport';
import { HevyImport } from './settings/HevyImport';
import { SocialProfile } from './settings/SocialProfile';
import { NotificationSettings } from './settings/NotificationSettings';
import { signOut as signOutSync, useSyncStatus } from '../sync/controller';
import type { AccentPref, MotionPref, ThemePref } from '../data/db';
import type { UnitSystem } from '../domain/units';
import { Sheet } from '../components/Sheet';

interface Row {
  key: string;
  label: string;
  sub: string;
}

/** Settings menu groups. Each row opens its own page at /settings/<key>. */
export const SETTINGS_GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: 'Account',
    rows: [
      { key: 'profile', label: 'BBR profile', sub: 'Name, username and what members see' },
      { key: 'account', label: 'Account and sync', sub: 'Sign-in and your cloud copy' },
      { key: 'notifications', label: 'Notifications', sub: 'Reminders, rest alarm and alerts' },
    ],
  },
  {
    title: 'Preferences',
    rows: [
      { key: 'goals', label: 'Goals and targets', sub: 'Calories, protein and water' },
      { key: 'display', label: 'Units and display', sub: 'Units, theme, color scheme and motion' },
    ],
  },
  {
    title: 'Your data',
    rows: [
      { key: 'import', label: 'Import from Hevy', sub: 'Bring in your workout history' },
      { key: 'data', label: 'Export and delete', sub: 'Backups, spreadsheets and deleting data' },
    ],
  },
  {
    title: 'About',
    rows: [{ key: 'about', label: 'About BBR', sub: 'Data sources, terms and version' }],
  },
];

const ALL_ROWS = SETTINGS_GROUPS.flatMap((g) => g.rows);

/** AC-08: the settings menu. */
export function Settings() {
  const sync = useSyncStatus();
  const [confirmOut, setConfirmOut] = useState(false);
  return (
    <div className="stack" style={{ gap: 20, maxWidth: 640 }}>
      {SETTINGS_GROUPS.map((g) => (
        <section key={g.title} className="settings-group" aria-labelledby={`sg-${g.title}`}>
          <h2 className="settings-group-title" id={`sg-${g.title}`}>{g.title}</h2>
          <ul className="settings-list">
            {g.rows.map((r) => (
              <li key={r.key}>
                <Link to={`/settings/${r.key}`} className="settings-row">
                  <span className="spacer">
                    <span className="settings-row-label">{r.label}</span>
                    <span className="xsmall muted">{r.sub}</span>
                  </span>
                  <span aria-hidden="true" className="settings-chevron">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {(sync.signedIn || sync.hasAccount) && (
        <section className="settings-group" aria-label="Sign out">
          <button type="button" className="btn btn-ghost btn-block settings-signout" onClick={() => setConfirmOut(true)}>Sign out</button>
          {sync.email && <p className="xsmall muted" style={{ textAlign: 'center', marginTop: 6 }}>Signed in as {sync.email}</p>}
        </section>
      )}
      <p className="xsmall muted">Built Beyond Reps · version {__APP_VERSION__}</p>
      <Sheet open={confirmOut} title="Sign out?" onClose={() => setConfirmOut(false)}>
        <p className="small">Your data stays safe in your cloud copy. Sign back in on any device to pick up where you left off.</p>
        <button type="button" className="btn btn-block" onClick={async () => { setConfirmOut(false); try { await signOutSync(); } catch { /* Signed out on this device even if the server could not be reached. */ } }}>Sign out</button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirmOut(false)}>Cancel</button>
      </Sheet>
    </div>
  );
}

/** One settings page, opened from the menu. */
export function SettingsPage() {
  const { section = '' } = useParams();
  const row = ALL_ROWS.find((r) => r.key === section);
  if (!row) return <Navigate to="/settings" replace />;
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <Link to="/settings" className="small">← Settings</Link>
      {section === 'profile' && <SocialProfile />}
      {section === 'account' && <CloudSync />}
      {section === 'notifications' && <NotificationSettings />}
      {section === 'goals' && <GoalsSettings />}
      {section === 'display' && <DisplaySettings />}
      {section === 'import' && <HevyImport />}
      {section === 'data' && <DataSettings />}
      {section === 'about' && <AboutSettings />}
    </div>
  );
}

function WaterGoalField() {
  const profile = useProfile();
  const units = profile?.units ?? 'metric';
  const goal = waterGoal(profile);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const unit = units === 'metric' ? 'ml' : 'fl oz';
  const toMl = (v: number) => (units === 'metric' ? v : Math.round(v * ML_PER_FL_OZ));
  const save = async (ml: number | null) => {
    if (ml !== null) {
      const problem = waterGoalProblem(ml);
      if (problem) return setError(problem);
    }
    setError('');
    await setWaterGoal(ml);
    setText('');
    setSaved(ml === null ? 'Back to your setup estimate.' : `Water goal set to ${formatVolume(ml, units)}.`);
  };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <h3 className="small" style={{ margin: 0 }}>Daily water goal</h3>
      <p className="small muted" style={{ margin: 0 }}>
        Now {formatVolume(goal, units)}{profile?.waterGoalMl ? ' (yours)' : ' (estimate from setup)'}.
      </p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <label className="visually-hidden" htmlFor="s-water">Water goal in {unit}</label>
        <input id="s-water" className="input" inputMode="decimal" style={{ maxWidth: 140 }} placeholder={String(units === 'metric' ? goal : Math.round(goal / ML_PER_FL_OZ))} value={text} onChange={(e) => setText(e.target.value)} />
        <span className="small muted" style={{ alignSelf: 'center' }}>{unit}</span>
        <button type="button" className="btn" disabled={!text.trim()} onClick={() => void save(toMl(Number(text.replace(',', '.'))))}>Save</button>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-ghost" onClick={() => void save(GALLON_ML)}>1 gallon ({units === 'metric' ? '3.8 L' : '128 fl oz'})</button>
        {profile?.waterGoalMl ? <button type="button" className="btn btn-ghost" onClick={() => void save(null)}>Use setup estimate</button> : null}
      </div>
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)', margin: 0 }}>{error}</p>}
      {saved && !error && <p className="small" role="status" style={{ color: 'var(--accent)', margin: 0 }}>{saved}</p>}
      <p className="xsmall muted" style={{ margin: 0 }}>Needs vary with body size, heat and training. If you have a heart or kidney condition, check with your doctor first.</p>
    </div>
  );
}

function GoalsSettings() {
  const profile = useProfile();
  return (
    <section className="card stack" aria-labelledby="s-profile">
      <h2 id="s-profile" style={{ fontSize: '1.125rem' }}>Goals and targets</h2>
      <p className="small muted">
        {profile?.targets
          ? `Training day ${profile.targets.trainingDay.kcal.toLocaleString('en-US')} kcal, rest day ${profile.targets.restDay.kcal.toLocaleString('en-US')} kcal, protein ${profile.targets.trainingDay.proteinG} g.`
          : 'No targets set yet.'}
      </p>
      <Link to="/onboarding" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>Update goal and targets</Link>
      <WaterGoalField />
    </section>
  );
}

const SCHEMES: { key: AccentPref; label: string; a: string; b: string }[] = [
  { key: 'teal', label: 'Electric Teal', a: '#00e5b0', b: '#38cfff' },
  { key: 'ice', label: 'Ice Blue', a: '#38cfff', b: '#7b8cff' },
  { key: 'volt', label: 'Volt Lime', a: '#b6f23c', b: '#00e5b0' },
  { key: 'ember', label: 'Ember Orange', a: '#ff7a3d', b: '#ffc14d' },
  { key: 'violet', label: 'Violet', a: '#9b7bff', b: '#ff6fb5' },
  { key: 'crimson', label: 'Crimson', a: '#ff4d6d', b: '#ff9a5a' },
];

function DisplaySettings() {
  const profile = useProfile();
  const settings = useSettings();
  const setUnits = async (units: UnitSystem) => {
    if (profile) await saveProfile({ ...profile, units }, 'Units changed');
  };
  return (
    <section className="card stack" aria-labelledby="s-display">
      <h2 id="s-display" style={{ fontSize: '1.125rem' }}>Units and display</h2>
      <div className="field">
        <label htmlFor="s-units">Units</label>
        <select id="s-units" className="input" value={profile?.units ?? 'metric'} onChange={(e) => setUnits(e.target.value as UnitSystem)} disabled={!profile}>
          <option value="metric">Metric (kg, cm, ml)</option>
          <option value="imperial">Imperial (lb, ft and in, fl oz)</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="s-theme">Theme</label>
        <select id="s-theme" className="input" value={settings.theme} onChange={(e) => updateSettings({ theme: e.target.value as ThemePref })}>
          <option value="dark">Dark</option>
          <option value="light">Light</option>
          <option value="high-contrast">High contrast</option>
          <option value="system">Match device</option>
        </select>
      </div>
      <fieldset className="field scheme-picker">
        <legend>Color scheme</legend>
        <div className="scheme-options">
          {SCHEMES.map((sc) => (
            <label key={sc.key} className="scheme-option">
              <input type="radio" name="accent" value={sc.key} checked={(settings.accent ?? 'teal') === sc.key} onChange={() => updateSettings({ accent: sc.key })} />
              <span className="scheme-swatch" style={{ background: `linear-gradient(135deg, ${sc.a}, ${sc.b})` }} aria-hidden="true" />
              <span className="small">{sc.label}</span>
            </label>
          ))}
        </div>
        <span className="xsmall muted">Changes buttons, highlights and links. The BBR logo stays teal.</span>
      </fieldset>
      <div className="field">
        <label htmlFor="s-motion">Motion</label>
        <select id="s-motion" className="input" value={settings.motion} onChange={(e) => updateSettings({ motion: e.target.value as MotionPref })}>
          <option value="system">Match device</option>
          <option value="reduce">Reduce motion</option>
        </select>
      </div>
      <p className="xsmall muted">Text size follows your browser and device settings.</p>
    </section>
  );
}

function AboutSettings() {
  return (
    <section className="card stack" aria-labelledby="s-sources">
      <h2 id="s-sources" style={{ fontSize: '1.125rem' }}>About BBR</h2>
      <h3 className="small" style={{ margin: 0 }}>Data sources</h3>
      <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
        <li>
          Food search: U.S. Department of Agriculture, Agricultural Research Service. <a href="https://fdc.nal.usda.gov" target="_blank" rel="noreferrer">FoodData Central</a> (SR Legacy). Public domain.
        </li>
        <li>
          Barcodes: <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> contributors, available under the Open Database License (ODbL). A barcode is sent to Open Food Facts only when you scan or type one.
        </li>
        <li>Exercise list: written for BBR. Barcode scanning uses ZXing (Apache-2.0).</li>
        <li>Muscle map body art: made for BBR with ChatGPT.</li>
      </ul>
      <Link to="/terms" className="small">Terms and privacy</Link>
      <p className="xsmall muted">Built Beyond Reps · version {__APP_VERSION__}</p>
    </section>
  );
}

/** AC-09 (reduced), AC-10: export and delete. */
function DataSettings() {
  const sync = useSyncStatus();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typed, setTyped] = useState('');
  const [exportUrl, setExportUrl] = useState<string | null>(null);

  const makeExport = async () => {
    const json = await exportAll();
    if (exportUrl) URL.revokeObjectURL(exportUrl);
    setExportUrl(URL.createObjectURL(new Blob([json], { type: 'application/json' })));
  };

  return (
    <>
      <section className="card stack" aria-labelledby="s-data">
        <h2 id="s-data" style={{ fontSize: '1.125rem' }}>Export and delete</h2>
        <p className="small muted">{sync.signedIn ? 'Your data is on this device and in your cloud copy. An export is a file you keep yourself.' : 'Your data is on this device and syncs to your cloud copy when you are online. An export is a file you keep yourself.'} Progress photos are never included.</p>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost" onClick={makeExport}>Prepare export</button>
          {exportUrl && (
            <a className="btn" href={exportUrl} download={`bbr-export-${new Date().toISOString().slice(0, 10)}.json`}>
              Download JSON
            </a>
          )}
        </div>
        <CsvExport />
        <button type="button" className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDelete(true)}>
          Delete all data
        </button>
      </section>

      <Sheet open={confirmDelete} title="Delete all data?" onClose={() => { setConfirmDelete(false); setTyped(''); }}>
        <p>This removes your profile, targets, every log and your photos from this device. It cannot be undone. Export first if you want a copy.{sync.hasAccount ? ' You will be signed out; your cloud copy is kept (delete it under Account and sync).' : ''}</p>
        <div className="field">
          <label htmlFor="s-confirm">Type DELETE to confirm</label>
          <input id="s-confirm" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </div>
        <button
          type="button"
          className="btn btn-danger"
          disabled={typed !== 'DELETE'}
          onClick={async () => {
            if (sync.hasAccount) await signOutSync();
            await deleteAllData();
            setConfirmDelete(false);
            navigate('/welcome', { replace: true });
          }}
        >
          Delete everything
        </button>
      </Sheet>
    </>
  );
}
