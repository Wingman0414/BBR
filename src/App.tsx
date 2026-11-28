import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useProfile } from './data/hooks';
import { useApplyPreferences } from './hooks/useApplyPreferences';
import { Home } from './screens/Home';
import { Onboarding } from './screens/Onboarding';
import { Calendar, Fuel, NotFound, Train } from './screens/Placeholder';
import { Progress } from './screens/Progress';
import { Settings } from './screens/Settings';
import { Welcome } from './screens/Welcome';

export function App() {
  useApplyPreferences();
  const profile = useProfile();
  const { pathname, state } = useLocation();
  // Set when setup has just saved a profile, so the redirect below cannot race the database update.
  const justSetUp = (state as { setupDone?: boolean } | null)?.setupDone === true;

  // Still reading IndexedDB: render nothing rather than flash the wrong screen.
  if (profile === undefined) return null;

  const firstRun = profile === null && !justSetUp;
  if (firstRun && pathname !== '/welcome' && pathname !== '/onboarding') {
    return <Navigate to="/welcome" replace />;
  }

  return (
    <Routes>
      <Route path="/welcome" element={firstRun ? <Welcome /> : <Navigate to="/home" replace />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<Home />} />
        <Route path="/train/*" element={<Train />} />
        <Route path="/fuel/*" element={<Fuel />} />
        <Route path="/progress/*" element={<Progress />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
