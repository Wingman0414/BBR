import { useEffect, useState } from 'react';
import { useSyncStatus } from '../../sync/controller';
import { ALARM_TONES, restSoundOn, restTone, setRestSound, setRestTone, playRestAlarm, primeAlarm, type AlarmTone } from '../../notify/alarm';
import {
  cachedPushSettings,
  disablePush,
  enablePush,
  loadPushSettings,
  pushOnHere,
  pushSupport,
  savePushSettings,
  sendTestAlert,
  type PushSettings,
} from '../../notify/push';

/** ST-05 Notifications: rest alarm, phone alerts on this device, and which alerts to get. */
export function NotificationSettings() {
  const { signedIn } = useSyncStatus();
  const support = pushSupport();
  const [on, setOn] = useState(pushOnHere);
  const [sound, setSound] = useState(restSoundOn);
  const [tone, setTone] = useState<AlarmTone>(restTone);
  const [prefs, setPrefs] = useState<PushSettings>(cachedPushSettings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    loadPushSettings()
      .then((s) => live && setPrefs(s))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [signedIn]);

  const run = async (fn: () => Promise<void>, done?: string) => {
    setBusy(true);
    setError('');
    setNote('');
    try {
      await fn();
      if (done) setNote(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const change = (patch: Partial<PushSettings>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    void run(() => savePushSettings(next));
  };

  return (
    <section className="card stack" aria-labelledby="s-notify" id="s-notify">
      <h2 id="s-notify" style={{ fontSize: '1.125rem' }}>Notifications</h2>

      <label className="choice">
        <input type="checkbox" checked={sound} onChange={(e) => { setRestSound(e.target.checked); setSound(e.target.checked); }} />
        <span>Rest alarm sound in the app</span>
        <span className="sub">A short sound and a buzz when rest ends while BBR is open. On iPhone the silent switch can mute it, and Safari cannot vibrate.</span>
      </label>
      {sound && (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend className="small muted" style={{ marginBottom: 8 }}>Alarm sound (tap one to hear it)</legend>
          {ALARM_TONES.map((t) => (
            <label key={t.id} className="choice">
              <input
                type="radio"
                name="alarm-tone"
                value={t.id}
                checked={tone === t.id}
                onChange={() => { setRestTone(t.id); setTone(t.id); primeAlarm(); playRestAlarm(t.id); }}
              />
              <span>{t.label}</span>
              <span className="sub">{t.sub}</span>
            </label>
          ))}
        </fieldset>
      )}
      <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { primeAlarm(); playRestAlarm(); }}>Play the alarm</button>

      <h3 style={{ fontSize: '1rem' }}>Alerts on this device</h3>
      <p className="small muted">Get the rest alarm and other alerts when your phone is locked or BBR is closed. They arrive as normal notifications with your notification sound.</p>
      {support === 'install-first' && (
        <p className="small" role="note">On iPhone, add BBR to your Home Screen first: tap Share, then Add to Home Screen. Open BBR from the new icon and come back here. Needs iOS 16.4 or later.</p>
      )}
      {support === 'unsupported' && <p className="small muted">This browser cannot show notifications from BBR.</p>}
      {!signedIn && <p className="small muted">Alerts need a connection.</p>}
      {support === 'supported' && signedIn && (
        on ? (
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn" disabled={busy} onClick={() => void run(sendTestAlert, 'Test alert sent. Lock your phone: it should arrive in about 5 seconds.')}>Send a test alert</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void run(async () => { await disablePush(); setOn(false); }, 'Alerts are off on this device.')}>Turn off on this device</button>
          </div>
        ) : (
          <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => void run(async () => { await enablePush(); setOn(true); setPrefs(cachedPushSettings()); }, 'Alerts are on for this device.')}>
            {busy ? 'Turning on…' : 'Turn on alerts'}
          </button>
        )
      )}

      {signedIn && (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }} disabled={busy}>
          <legend className="small muted">Which alerts</legend>
          <label className="choice">
            <input type="checkbox" checked={prefs.rest} onChange={(e) => change({ rest: e.target.checked })} />
            <span>Rest is over</span>
            <span className="sub">When the rest timer ends and BBR is not on screen.</span>
          </label>
          <label className="choice">
            <input type="checkbox" checked={prefs.social} onChange={(e) => change({ social: e.target.checked })} />
            <span>Likes, comments and follow requests</span>
            <span className="sub">These always appear under the bell in the app too.</span>
          </label>
          <label className="choice">
            <input type="checkbox" checked={prefs.morning} onChange={(e) => change({ morning: e.target.checked })} />
            <span>Morning reminder</span>
            <span className="sub">“Today: your next routine”, once a day.</span>
          </label>
          {prefs.morning && (
            <div className="field">
              <label htmlFor="s-morning-time">Reminder time</label>
              <input id="s-morning-time" className="input" type="time" value={prefs.morningTime} onChange={(e) => /^\d\d:\d\d$/.test(e.target.value) && change({ morningTime: e.target.value })} />
            </div>
          )}
        </fieldset>
      )}
      <p className="xsmall muted">A live countdown on the lock screen needs the iPhone app, which comes later. Alerts never include body weight, food or check-in details.</p>
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
      {note && <p className="small" role="status">{note}</p>}
    </section>
  );
}
