import { useCallback, useEffect, useState } from 'react';
import { useSyncStatus } from '../../sync/controller';
import { isAdmin, openReports, resolveReport, unsuspend, REPORT_REASONS, type OpenReport } from '../../social/safety';
import { timeAgo } from './PostCard';

const reasonLabel = (r: string) => REPORT_REASONS.find((x) => x.value === r)?.label ?? r;

/** AD-01 Reports for BBR admins: dismiss, hide the post or comment, or suspend the account. */
export function AdminReports() {
  const { signedIn } = useSyncStatus();
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [reports, setReports] = useState<OpenReport[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const ok = await isAdmin();
      setAdmin(ok);
      if (ok) setReports(await openReports());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load reports.');
    }
  }, []);

  useEffect(() => {
    if (signedIn) void load();
  }, [signedIn, load]);

  const act = (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    fn()
      .then(load)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Something went wrong.'))
      .finally(() => setBusy(false));
  };

  if (!signedIn) return <p className="small muted">Connect to the internet to review reports.</p>;
  if (admin === false) return <p className="small muted">Only BBR admins can see reports.</p>;

  return (
    <div className="stack" style={{ gap: 16, maxWidth: 720 }}>
      <p className="small muted">Open reports, oldest first. Acting on one closes every open report on the same post, comment or profile. Reporters are never shown to the person reported.</p>
      {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
      {reports === null && !error && <p className="small muted">Loading…</p>}
      {reports && reports.length === 0 && <p className="card small">No open reports.</p>}
      {reports?.map((r) => (
        <article key={r.id} className="card stack" aria-label={`Report on ${r.targetType} by @${r.targetUsername ?? 'unknown'}`} style={{ gap: 8 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            <span className="tag" style={{ cursor: 'default' }}>{r.targetType}</span>
            <b>{reasonLabel(r.reason)}</b>
            <span className="xsmall muted spacer">{timeAgo(r.createdAt)} · from @{r.reporterUsername ?? 'unknown'}{r.reportsOnTarget > 1 ? ` · ${r.reportsOnTarget} reports on this` : ''}</span>
          </div>
          <p className="small">About <b>@{r.targetUsername ?? 'unknown'}</b>{r.suspended ? ' (suspended)' : ''}{r.hidden ? ' · already hidden' : ''}</p>
          <blockquote className="small" style={{ margin: 0, paddingLeft: 10, borderLeft: '3px solid var(--border, #263039)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.preview}</blockquote>
          {r.details && <p className="small muted" style={{ overflowWrap: 'anywhere' }}>Reporter's note: {r.details}</p>}
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(() => resolveReport(r.id, 'dismiss'))}>Dismiss</button>
            {r.targetType !== 'profile' && !r.hidden && (
              <button type="button" className="btn" disabled={busy} onClick={() => act(() => resolveReport(r.id, 'hide'))}>Hide {r.targetType}</button>
            )}
            {r.suspended ? (
              r.targetUser && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(() => unsuspend(r.targetUser!))}>Lift suspension</button>
            ) : (
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => act(() => resolveReport(r.id, 'suspend'))}>Suspend account</button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
