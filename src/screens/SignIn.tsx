import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createAccount, readRecoveryLink, requestPasswordReset, setNewPassword, signIn } from '../sync/controller';

type Mode = 'signin' | 'create' | 'forgot' | 'reset';

/** AC-00. A BBR account is required before using the app (alex, 28 Nov 2026). There is no skip. */
export function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<Mode>('signin');
  const [tokens, setTokens] = useState<{ access_token: string; refresh_token: string } | null>(null);
  const [confirm, setConfirm] = useState('');
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Signing in swaps this page for the app while the first sync is still running: skip updates once it is gone.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // A password reset link opens this page with the reset details after the #.
  useEffect(() => {
    const link = readRecoveryLink(hash);
    if (!link) return;
    if ('tokens' in link) {
      setTokens(link.tokens);
      setMode('reset');
      setError('');
    } else {
      setMode('forgot');
      setError(link.error);
    }
    // Take the one-time details out of the address bar and history.
    if (typeof window !== 'undefined' && window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }, [hash]);

  const validEmail = /.+@.+\..+/.test(email);
  const canSubmit =
    !busy &&
    (mode === 'forgot'
      ? validEmail
      : mode === 'reset'
        ? password.length >= 10 && password === confirm
        : validEmail && password.length >= (mode === 'create' ? 10 : 1) && (mode === 'signin' || (adult && terms)));

  const submit = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'signin') {
        await signIn(email, password);
      } else if (mode === 'forgot') {
        await requestPasswordReset(email);
        setNotice(`If ${email.trim()} has a BBR account, we emailed it a link to reset the password. Open it on this device.`);
        setMode('signin');
      } else if (mode === 'reset') {
        if (tokens) {
          await setNewPassword(tokens, password);
          if (mounted.current) void navigate('/home', { replace: true });
        }
      } else if (!(await createAccount(email, password, { adult, terms }))) {
        setNotice(`We emailed a confirmation link to ${email}. Open it, then come back and sign in here.`);
        setMode('signin');
      }
    } catch (e) {
      if (mounted.current) setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      if (mounted.current) setBusy(false);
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
          {(mode === 'forgot' || mode === 'reset') && (
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{mode === 'forgot' ? 'Reset your password' : 'Choose a new password'}</h2>
          )}
          {mode === 'forgot' && <p className="small" style={{ color: '#9AA7B2', margin: 0 }}>Enter your account email and we will send you a link to choose a new password.</p>}
          {(mode === 'signin' || mode === 'create') && (
          <div className="segmented" role="group" aria-label="Account">
            <button type="button" aria-pressed={mode === 'signin'} onClick={() => { setMode('signin'); setError(''); }}>Sign in</button>
            <button type="button" aria-pressed={mode === 'create'} onClick={() => { setMode('create'); setError(''); }}>Create account</button>
          </div>
          )}
          {mode !== 'reset' && (
            <label className="field">
              <span>Email</span>
              <input className="input" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
          )}
          {mode !== 'forgot' && (
            <label className="field">
              <span>{mode === 'reset' ? 'New password (at least 10 characters)' : `Password${mode === 'create' ? ' (at least 10 characters)' : ''}`}</span>
              <input className="input" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          {mode === 'reset' && (
            <label className="field">
              <span>Type it again</span>
              <input className="input" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
          )}
          {mode === 'reset' && confirm.length > 0 && confirm !== password && <p className="small" style={{ margin: 0, color: 'var(--warning)' }}>The two passwords do not match.</p>}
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
            {busy ? 'Please wait…' : { signin: 'Sign in', create: 'Create account', forgot: 'Send reset link', reset: 'Save new password' }[mode]}
          </button>
          {mode === 'signin' && (
            <button type="button" className="link-btn small" style={{ color: '#00E5B0', background: 'none', border: 0, padding: 4, cursor: 'pointer', font: 'inherit', justifySelf: 'center' }} onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}>
              Forgot password?
            </button>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button type="button" className="small" style={{ color: '#9AA7B2', background: 'none', border: 0, padding: 4, cursor: 'pointer', font: 'inherit', justifySelf: 'center' }} onClick={() => { setMode('signin'); setError(''); setTokens(null); setPassword(''); setConfirm(''); }}>
              Back to sign in
            </button>
          )}
          {error && <p className="small" role="alert" style={{ color: 'var(--warning)' }}>{error}</p>}
        </form>
      </div>
    </div>
  );
}
