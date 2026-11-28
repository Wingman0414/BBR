import { useRegisterSW } from 'virtual:pwa-register/react';

/** SS-04: offer the new version instead of reloading under the user. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <div role="status" className="card row" style={{ position: 'fixed', left: 16, right: 16, bottom: 'calc(var(--nav-h) + 16px)', zIndex: 30, maxWidth: 480, margin: '0 auto', border: '1px solid var(--accent)' }}>
      <span className="spacer">A new version of BBR is ready.</span>
      <button type="button" className="btn btn-ghost" onClick={() => setNeedRefresh(false)}>Later</button>
      <button type="button" className="btn" onClick={() => updateServiceWorker(true)}>Reload</button>
    </div>
  );
}
