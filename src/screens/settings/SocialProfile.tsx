import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSyncStatus } from '../../sync/controller';
import { useExercises, useFinishedWorkouts, useProfile } from '../../data/hooks';
import { exerciseMap } from '../../data/training';
import { isAdmin } from '../../social/safety';
import { getMyProfile, normalizeUsername, profileErrors, saveMyProfile, USERNAME_RULE } from '../../social/profiles';
import { FOCUS_TAGS, MAX_FEATURED, MAX_FOCUS, featuredOptions, trainingStats, type FeaturedLift, type FocusTag } from '../../domain/showcase';
import { liftValue } from '../social/Showcase';

/** ST-03 BBR profile card: the only thing other members can see about you (no body, food or goal data). */
export function SocialProfile() {
  const { signedIn } = useSyncStatus();
  const units = useProfile()?.units ?? 'metric';
  const workouts = useFinishedWorkouts();
  const exercises = useExercises();
  const [loaded, setLoaded] = useState(false);
  const [exists, setExists] = useState(false);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [discoverable, setDiscoverable] = useState(true);
  const [focus, setFocus] = useState<FocusTag[]>([]);
  const [featured, setFeatured] = useState<FeaturedLift[]>([]);
  const [showStats, setShowStats] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [admin, setAdmin] = useState(false);

  const options = useMemo(() => featuredOptions(workouts ?? [], exerciseMap(exercises ?? [])), [workouts, exercises]);
  const stats = useMemo(() => trainingStats(workouts ?? []), [workouts]);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    getMyProfile()
      .then((p) => {
        if (!live) return;
        if (p) {
          setExists(true);
          setUsername(p.username);
          setDisplayName(p.displayName);
          setBio(p.bio);
          setDiscoverable(p.discoverable);
          setFocus(p.focus);
          setFeatured(p.featured);
          setShowStats(p.stats !== null);
        }
        setLoaded(true);
      })
      .then(() => isAdmin())
      .then((ok) => live && setAdmin(!!ok))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load your profile.'));
    return () => {
      live = false;
    };
  }, [signedIn]);

  const problems = profileErrors({ username: normalizeUsername(username), displayName, bio });
  const toggleFocus = (t: FocusTag) => setFocus((f) => (f.includes(t) ? f.filter((x) => x !== t) : f.length >= MAX_FOCUS ? f : [...f, t]));
  const setSlot = (i: number, exerciseId: string) => {
    const next = [...featured];
    const o = options.find((x) => x.exerciseId === exerciseId);
    if (o) next[i] = { exercise: o.exercise, kind: o.kind, value: o.value, ...(o.top ? { top: true as const } : {}) };
    else next.splice(i, 1);
    setFeatured(next.filter(Boolean).slice(0, MAX_FEATURED));
  };
  // Featured lifts are a copy: pick again to refresh a value after a new best.
  const slotId = (f?: FeaturedLift) => options.find((o) => f && o.exercise === f.exercise)?.exerciseId ?? '';

  return (
    <section className="card stack" aria-labelledby="s-social">
      <h2 id="s-social" style={{ fontSize: '1.125rem' }}>BBR profile</h2>
      <p className="xsmall muted">Other BBR members can see what you put here. Body weight, measurements, photos, food and goals are never shown.</p>
      {!signedIn ? (
        <p className="small muted">Connect to the internet to set up your profile.</p>
      ) : !loaded && !error ? (
        <p className="small muted">Loading…</p>
      ) : (
        <form
          className="stack"
          style={{ gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            setSaved(false);
            saveMyProfile({ username, displayName, bio, discoverable, focus, featured, stats: showStats ? stats : null })
              .then(() => {
                setExists(true);
                setUsername(normalizeUsername(username));
                setSaved(true);
              })
              .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save.'))
              .finally(() => setBusy(false));
          }}
        >
          <label className="field">
            <span>Username</span>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={21} aria-describedby="s-social-rule" />
          </label>
          <p id="s-social-rule" className="xsmall muted">{USERNAME_RULE}</p>
          <label className="field">
            <span>Display name</span>
            <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} />
          </label>
          <label className="field">
            <span>Bio (optional)</span>
            <textarea className="input" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={2} />
          </label>

          <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
            <legend className="small" style={{ marginBottom: 6 }}>Training focus (up to {MAX_FOCUS})</legend>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              {FOCUS_TAGS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className="tag"
                  aria-pressed={focus.includes(t)}
                  disabled={!focus.includes(t) && focus.length >= MAX_FOCUS}
                  onClick={() => toggleFocus(t)}
                  style={focus.includes(t) ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
                >
                  {t}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
            <legend className="small" style={{ marginBottom: 6 }}>Featured lifts (up to {MAX_FEATURED}, optional)</legend>
            {options.length === 0 ? (
              <p className="xsmall muted">Finish a workout to pick lifts to show.</p>
            ) : (
              Array.from({ length: Math.min(MAX_FEATURED, featured.length + 1) }, (_, i) => (
                <label key={i} className="field">
                  <span className="visually-hidden">Featured lift {i + 1}</span>
                  <select className="input" value={slotId(featured[i])} onChange={(e) => setSlot(i, e.target.value)}>
                    <option value="">{featured[i] ? 'Remove' : 'Add a lift…'}</option>
                    {options
                      .filter((o) => o.exerciseId === slotId(featured[i]) || !featured.some((f) => f.exercise === o.exercise))
                      .map((o) => (
                        <option key={o.exerciseId} value={o.exerciseId}>{o.exercise}: {liftValue(o, units)}</option>
                      ))}
                  </select>
                </label>
              ))
            )}
            <p className="xsmall muted">Weighted lifts show the heaviest weight you have logged. Pick a lift again to refresh it after a new best.</p>
          </fieldset>

          <label className="choice">
            <input type="checkbox" checked={showStats} onChange={(e) => setShowStats(e.target.checked)} />
            <span>Show training stats</span>
            <span className="sub">Workouts in total and this month, and your weekly streak (now {stats.total}, {stats.thisMonth} and {stats.weekStreak} {stats.weekStreak === 1 ? 'week' : 'weeks'}).</span>
          </label>
          <label className="choice">
            <input type="checkbox" checked={discoverable} onChange={(e) => setDiscoverable(e.target.checked)} />
            <span>Show me in search</span>
          </label>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <button type="submit" className="btn" disabled={busy || problems.length > 0}>{busy ? 'Saving…' : exists ? 'Save profile' : 'Create profile'}</button>
            {exists && <Link to="/people" className="btn btn-ghost">Find people</Link>}
            {exists && <Link to={`/people/${normalizeUsername(username)}`} className="btn btn-ghost">View my profile</Link>}
            {admin && <Link to="/admin/reports" className="btn btn-ghost">Review reports</Link>}
          </div>
          {saved && <p className="small" role="status">Profile saved.</p>}
        </form>
      )}
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
    </section>
  );
}
