import { useState } from 'react';
import { Link } from 'react-router-dom';
import { createAccount, signIn } from '../sync/controller';

/** AC-00. A BBR account is required before using the app (alex, 28 Nov 2026). There is no skip. */
export function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'create'>('signin');
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const canSubmit =
    !busy && /.+@.+\..+/.test(email) && password.length >= (mode === 'create' ? 10 : 1) && (mode === 'signin' || (adult && terms));

  const submit = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'signin') {
        await signIn(email, password);
      } else if (!(await createAccount(email, password, { adult, terms }))) {
        setNotice(`We emailed a confirmation link to ${email}. Open it, then come back and sign in here.`);
        setMode('signin');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="welcome" style={{ minHeight: '100dvh', background: '#080B0E', color: '#F4F7FA', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="stack" style={{ maxWidth: 420, width: '100%', gap: 20 }}>
        <img src={`${import.meta.env.BASE_URL}bbr-logo.png`} alt="Built Beyond Reps. Train, Fuel, Recover, Evolve." width={1200} height={613} style={{ width: '100%', height: 'auto' }} />
        <p style={{ color: '#9AA7B2', textAlign: 'center' }}>Sign in or create your BBR account to start. Once you are signed in, BBR keeps working offline.</p>
        <form
          className="stack"
          style={{ gap: 10 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) void submit();
          }}
        >
          <div className="segmented" role="group" aria-label="Account">
            <button type="button" aria-pressed={mode === 'signin'} onClick={() => { setMode('signin'); setError(''); }}>Sign in</button>
            <button type="button" aria-pressed={mode === 'create'} onClick={() => { setMode('create'); setError(''); }}>Create account</button>
          </div>
          <label className="field">
            <span>Email</span>
            <input className="input" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            <span>Password{mode === 'create' ? ' (at least 10 characters)' : ''}</span>
            <input className="input" type="password" autoComplete={mode === 'create' ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {mode === 'create' && (
            <>
              <label className="choice">
                <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
                <span>I am 18 or older</span>
              </label>
              <label className="choice">
                <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                <span>I agree to the BBR terms, community rules and privacy notice</span>
              </label>
              <Link to="/terms" className="small" style={{ color: '#00E5B0' }}>Read the terms and privacy notice</Link>
            </>
          )}
          {notice && <p className="small" role="status">{notice}</p>}
          <button type="submit" className="btn btn-block" style={{ background: '#00E5B0', color: '#080B0E' }} disabled={!canSubmit}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
          {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
        </form>
      </div>
    </div>
  );
}
