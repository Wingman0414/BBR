import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type ProgressPhoto } from '../../data/db';
import { addPhoto, deletePhoto } from '../../data/progress';
import { POSE_LABEL, POSES, type Pose } from '../../domain/body';
import { localDay } from '../../domain/dates';
import { Sheet } from '../../components/Sheet';

const longDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Object URL for stored bytes, released when no longer shown. */
function useBytesUrl(bytes: ArrayBuffer | undefined, type = 'image/jpeg') {
  const url = useMemo(() => (bytes ? URL.createObjectURL(new Blob([bytes], { type })) : undefined), [bytes, type]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

function Thumb({ photo, selected, onClick }: { photo: ProgressPhoto; selected: boolean; onClick: () => void }) {
  const url = useBytesUrl(photo.thumb, photo.type);
  return (
    <button type="button" className="photo-thumb" aria-pressed={selected} onClick={onClick} aria-label={`${POSE_LABEL[photo.pose]} photo, ${longDate(photo.day)}`}>
      {url && <img src={url} alt="" />}
      <span className="xsmall">{POSE_LABEL[photo.pose]}</span>
    </button>
  );
}

function FullPhoto({ photo }: { photo: ProgressPhoto }) {
  const url = useBytesUrl(photo.data, photo.type);
  return url ? <img className="photo-full" src={url} alt={`${POSE_LABEL[photo.pose]} progress photo, ${longDate(photo.day)}`} /> : null;
}

const daysBetween = (a: string, b: string) => Math.round(Math.abs(Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 864e5);

/** PR-04 progress photos: stored only on this device. */
export function Photos() {
  const photos = useLiveQuery(() => db.photos.orderBy('day').reverse().toArray(), []);
  const [shown, setShown] = useState(false);
  const [pose, setPose] = useState<Pose | 'all'>('all');
  const [file, setFile] = useState<File | null>(null);
  const [newDay, setNewDay] = useState(localDay());
  const [newPose, setNewPose] = useState<Pose>('front');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState<ProgressPhoto | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  if (!photos) return null;

  const list = photos.filter((p) => pose === 'all' || p.pose === pose);
  const pair = picked.map((id) => photos.find((p) => p.id === id)).filter((p): p is ProgressPhoto => !!p).sort((a, b) => a.day.localeCompare(b.day));

  const save = async () => {
    if (!file) return;
    setSaving(true);
    setError('');
    try {
      await addPhoto(file, newDay, newPose);
      setFile(null);
      setShown(true);
    } catch {
      setError('That photo could not be read. Try a JPEG or PNG, or take it again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <section className="card stack">
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <h2 className="spacer" style={{ fontSize: '1.125rem' }}>Progress photos</h2>
          <button type="button" className="btn" onClick={() => input.current?.click()}>+ Add photo</button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            aria-label="Choose a photo"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) {
                setNewDay(localDay());
                setError('');
                setFile(f);
              }
            }}
          />
        </div>
        <p className="xsmall muted">Photos stay on this device only. They are never uploaded and are not part of data exports. Same light, pose and time of day makes comparisons fair.</p>
      </section>

      {photos.length > 0 && (
        <>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <div className="segmented spacer" role="group" aria-label="Pose" style={{ minWidth: 260 }}>
              <button type="button" aria-pressed={pose === 'all'} onClick={() => setPose('all')}>All</button>
              {POSES.map((p) => <button key={p} type="button" aria-pressed={pose === p} onClick={() => setPose(p)}>{POSE_LABEL[p]}</button>)}
            </div>
            {shown && photos.length > 1 && (
              <button type="button" className="btn btn-ghost" aria-pressed={comparing} onClick={() => { setComparing((c) => !c); setPicked([]); }}>
                {comparing ? 'Cancel compare' : 'Compare'}
              </button>
            )}
          </div>
          {!shown ? (
            <section className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
              <p className="small muted">{photos.length} {photos.length === 1 ? 'photo' : 'photos'} hidden for privacy.</p>
              <button type="button" className="btn btn-soft" onClick={() => setShown(true)}>Show photos</button>
            </section>
          ) : (
            <>
              {comparing && (
                <div className="row card" role="status">
                  <span className="spacer small">{picked.length < 2 ? `Pick ${2 - picked.length} ${picked.length ? 'more photo' : 'photos'} to compare.` : 'Ready to compare.'}</span>
                  <button type="button" className="btn" disabled={pair.length < 2} onClick={() => setShowCompare(true)}>Compare</button>
                </div>
              )}
              <div className="photo-grid">
                {list.map((p) => (
                  <div key={p.id} className="stack" style={{ gap: 4 }}>
                    <Thumb
                      photo={p}
                      selected={picked.includes(p.id!)}
                      onClick={() => {
                        if (!comparing) return setViewing(p);
                        setPicked((x) => (x.includes(p.id!) ? x.filter((i) => i !== p.id) : [...x.slice(-1), p.id!]));
                      }}
                    />
                    <span className="xsmall muted">{longDate(p.day)}</span>
                  </div>
                ))}
              </div>
              <button type="button" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => { setShown(false); setComparing(false); }}>Hide photos</button>
            </>
          )}
        </>
      )}

      <Sheet open={file !== null} title="Add progress photo" onClose={() => setFile(null)}>
        <label className="field">
          <span>Date taken</span>
          <input className="input" type="date" value={newDay} max={localDay()} onChange={(e) => setNewDay(e.target.value || localDay())} />
        </label>
        <div className="field">
          <span>Pose</span>
          <div className="segmented" role="group" aria-label="Pose of the new photo">
            {POSES.map((p) => <button key={p} type="button" aria-pressed={newPose === p} onClick={() => setNewPose(p)}>{POSE_LABEL[p]}</button>)}
          </div>
        </div>
        {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
        <button type="button" className="btn btn-block" disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save photo'}</button>
      </Sheet>

      <Sheet open={viewing !== null} title={viewing ? `${POSE_LABEL[viewing.pose]} · ${longDate(viewing.day)}` : 'Photo'} onClose={() => { setViewing(null); setConfirmDelete(false); }}>
        {viewing && (
          <>
            <FullPhoto photo={viewing} />
            {confirmDelete ? (
              <div className="stack" style={{ gap: 8 }}>
                <p className="small">Delete this photo from this device? This cannot be undone.</p>
                <button type="button" className="btn btn-danger btn-block" onClick={async () => { await deletePhoto(viewing.id!); setViewing(null); setConfirmDelete(false); }}>Delete photo</button>
                <button type="button" className="btn btn-ghost btn-block" onClick={() => setConfirmDelete(false)}>Keep it</button>
              </div>
            ) : (
              <button type="button" className="btn btn-danger btn-block" onClick={() => setConfirmDelete(true)}>Delete…</button>
            )}
          </>
        )}
      </Sheet>

      <Sheet open={showCompare && pair.length === 2} title="Compare photos" onClose={() => setShowCompare(false)}>
        {pair.length === 2 && (
          <>
            <p className="small muted">{daysBetween(pair[0]!.day, pair[1]!.day)} days apart.</p>
            <div className="photo-compare">
              {pair.map((p) => (
                <figure key={p.id}>
                  <FullPhoto photo={p} />
                  <figcaption className="xsmall muted">{longDate(p.day)} · {POSE_LABEL[p.pose]}</figcaption>
                </figure>
              ))}
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
