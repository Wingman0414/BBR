import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProfile, useSettings } from '../data/hooks';
import { deleteAllData, exportAll, saveProfile, updateSettings } from '../data/repo';
import { CloudSync } from './settings/CloudSync';
import { CsvExport } from './settings/CsvExport';
import { HevyImport } from './settings/HevyImport';
import { SocialProfile } from './settings/SocialProfile';
import { NotificationSettings } from './settings/NotificationSettings';
import { signOut as signOutSync, useSyncStatus } from '../sync/controller';
import type { MotionPref, ThemePref } from '../data/db';
import type { UnitSystem } from '../domain/units';
import { Sheet } from '../components/Sheet';

/** AC-08, AC-09 (reduced), AC-10. */
export function Settings() {
  const sync = useSyncStatus();
  const profile = useProfile();
  const settings = useSettings();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typed, setTyped] = useState('');
  const [exportUrl, setExportUrl] = useState<string | null>(null);

  const setUnits = async (units: UnitSystem) => {
    if (profile) await saveProfile({ ...profile, units }, 'Units changed');
  };

  const makeExport = async () => {
    const json = await exportAll();
    if (exportUrl) URL.revokeObjectURL(exportUrl);
    setExportUrl(URL.createObjectURL(new Blob([json], { type: 'application/json' })));
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 640 }}>
      <section className="card stack" aria-labelledby="s-profile">
        <h2 id="s-profile" style={{ fontSize: '1.125rem' }}>Profile and targets</h2>
        <p className="small muted">
          {profile?.targets
            ? `Training day ${profile.targets.trainingDay.kcal.toLocaleString('en-US')} kcal, rest day ${profile.targets.restDay.kcal.toLocaleString('en-US')} kcal, protein ${profile.targets.trainingDay.proteinG} g.`
            : 'No targets set yet.'}
        </p>
        <Link to="/onboarding" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>Update goal and targets</Link>
      </section>

      <section className="card stack" aria-labelledby="s-display">
        <h2 id="s-display" style={{ fontSize: '1.125rem' }}>Display</h2>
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
        <div className="field">
          <label htmlFor="s-motion">Motion</label>
          <select id="s-motion" className="input" value={settings.motion} onChange={(e) => updateSettings({ motion: e.target.value as MotionPref })}>
            <option value="system">Match device</option>
            <option value="reduce">Reduce motion</option>
          </select>
        </div>
        <p className="xsmall muted">Text size follows your browser and device settings.</p>
      </section>

      <section className="card stack" aria-labelledby="s-sources">
        <h2 id="s-sources" style={{ fontSize: '1.125rem' }}>Data sources</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>
            Food search: U.S. Department of Agriculture, Agricultural Research Service. <a href="https://fdc.nal.usda.gov" target="_blank" rel="noreferrer">FoodData Central</a> (SR Legacy). Public domain.
          </li>
          <li>
            Barcodes: <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> contributors, available under the Open Database License (ODbL). A barcode is sent to Open Food Facts only when you scan or type one.
          </li>
          <li>Exercise list: written for BBR. Barcode scanning uses ZXing (Apache-2.0).</li>
        </ul>
      </section>

      <SocialProfile />

      <NotificationSettings />

      <CloudSync />

      <HevyImport />

      <section className="card stack" aria-labelledby="s-data">
        <h2 id="s-data" style={{ fontSize: '1.125rem' }}>Your data</h2>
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

      <p className="xsmall muted">Built Beyond Reps · version {__APP_VERSION__}</p>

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
    </div>
  );
}
