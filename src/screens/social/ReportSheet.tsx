import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { REPORT_REASONS, report, type ReportReason, type ReportTarget } from '../../social/safety';

/** SO-06 Report a post, comment or profile. Reports go to BBR's admin; the person reported is not told who reported them. */
export function ReportSheet({ target, onClose }: { target: { type: ReportTarget; id: string; label: string } | null; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const close = () => {
    setReason('');
    setDetails('');
    setError('');
    setSent(false);
    onClose();
  };

  return (
    <Sheet open={!!target} title={`Report ${target?.label ?? ''}`} onClose={close}>
      {sent ? (
        <>
          <p role="status">Thanks. Your report was sent for review. The person you reported is not told who reported them.</p>
          <p className="small muted">You can also block or mute them from their profile.</p>
          <button type="button" className="btn btn-block" onClick={close}>Done</button>
        </>
      ) : (
        <form
          className="stack"
          style={{ gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!target || !reason) return;
            setBusy(true);
            setError('');
            report(target.type, target.id, reason, details)
              .then(() => setSent(true))
              .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not send the report.'))
              .finally(() => setBusy(false));
          }}
        >
          <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
            <legend className="small" style={{ marginBottom: 6 }}>What's wrong?</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r.value} className="choice">
                <input type="radio" name="report-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} />
                <span>{r.label}</span>
              </label>
            ))}
          </fieldset>
          <label className="field">
            <span>Details (optional)</span>
            <textarea className="input" rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-block" disabled={busy || !reason}>{busy ? 'Sending…' : 'Send report'}</button>
          {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
        </form>
      )}
    </Sheet>
  );
}
