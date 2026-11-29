import { Link } from 'react-router-dom';
import { useSyncStatus } from '../sync/controller';

/**
 * AC-11. Plain-language terms, community rules and privacy notice for BBR accounts.
 * Draft pending the open privacy and legal review (see docs/DECISIONS.md); not legal advice.
 */
export function Terms() {
  const { hasAccount } = useSyncStatus();
  return (
    <div style={{ minHeight: '100dvh', padding: 24, display: 'grid', justifyItems: 'center' }}>
      <article className="stack" style={{ maxWidth: 640, gap: 12 }}>
        <Link to={hasAccount ? '/settings/about' : '/signin'} className="small">← Back</Link>
        <h1 style={{ fontSize: '1.5rem' }}>BBR terms and privacy</h1>
        <p className="xsmall muted">Draft, 28 Nov 2026. This will be reviewed before BBR opens to new members.</p>

        <h2 style={{ fontSize: '1.125rem' }}>Who can use BBR</h2>
        <p className="small">You must be 18 or older. One account per person. Keep your password to yourself.</p>

        <h2 style={{ fontSize: '1.125rem' }}>What stays private</h2>
        <p className="small">
          Your logs, body weight, measurements, food diary, recipes, plans, check-ins and readiness are stored in your private cloud copy
          and on your devices. Only you can read them. Progress photos never leave your device.
        </p>

        <h2 style={{ fontSize: '1.125rem' }}>What other members can see</h2>
        <p className="small">
          Your profile card: username, display name and bio. You can hide it from search in Settings. Workouts are shared only when you
          choose to share them, and only with followers you have accepted.
        </p>

        <h2 style={{ fontSize: '1.125rem' }}>Community rules</h2>
        <ul className="small" style={{ paddingLeft: 20 }}>
          <li>Be respectful. No harassment, hate or threats.</li>
          <li>No unsafe diet or training challenges, and no pressure on others to lose weight fast or train through injury.</li>
          <li>No spam, ads or fake accounts.</li>
          <li>Share only your own workouts.</li>
        </ul>
        <p className="small">
          You can block, mute or report anyone. Reports go to BBR's admin, who sees the reported post, comment or profile and can hide it or
          suspend the account. The person reported is not told who reported them. Blocking ends any follow, and the blocked person can no
          longer find you or see your posts, likes or comments.
        </p>

        <h2 style={{ fontSize: '1.125rem' }}>Health</h2>
        <p className="small">BBR is a tracking tool, not medical advice. Estimates such as readiness are labelled as estimates. Talk to a health professional about any health concern.</p>

        <h2 style={{ fontSize: '1.125rem' }}>Your data, your choice</h2>
        <p className="small">
          You can export your data from Settings at any time. Delete account (in Settings) removes your sign-in, cloud copy and profile from
          the server, and the data on that device. Data is stored with Supabase in the United States.
        </p>
      </article>
    </div>
  );
}
