import { Link, useNavigate } from 'react-router-dom';
import { saveProfile } from '../data/repo';
import { defaultProfile } from './Onboarding';

/** AC-01. The approved primary logo, unaltered, on black. */
export function Welcome() {
  const navigate = useNavigate();
  return (
    <div className="welcome" style={{ minHeight: '100dvh', background: '#080B0E', color: '#F4F7FA', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="stack" style={{ maxWidth: 560, width: '100%', alignItems: 'center', textAlign: 'center', gap: 24 }}>
        <img src={`${import.meta.env.BASE_URL}bbr-logo.png`} alt="Built Beyond Reps. Train, Fuel, Recover, Evolve." width={1200} height={613} style={{ width: '100%', height: 'auto' }} />
        <p style={{ color: '#9AA7B2', maxWidth: 420 }}>
          Your training, nutrition, progress and recovery in one place. Your data is private to your account and works offline on this device.
        </p>
        <div className="stack" style={{ width: '100%', maxWidth: 360 }}>
          <Link to="/onboarding" className="btn btn-block" style={{ background: '#00E5B0', color: '#080B0E' }}>
            Set up BBR
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            style={{ color: '#F4F7FA', borderColor: '#6B7A87' }}
            onClick={async () => {
              await saveProfile({ ...defaultProfile(), onboardingComplete: false }, 'Skipped setup');
              navigate('/home', { replace: true, state: { setupDone: true } });
            }}
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
