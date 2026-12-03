import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useProfile } from './data/hooks';
import { useApplyPreferences } from './hooks/useApplyPreferences';
import { Home } from './screens/Home';
import { Onboarding } from './screens/Onboarding';
import { NotFound } from './screens/Placeholder';
import { Calendar } from './screens/calendar/Calendar';
import { FuelLayout } from './screens/fuel/FuelLayout';
import { Diary } from './screens/fuel/Diary';
import { AddFood } from './screens/fuel/AddFood';
import { FoodForm, Foods } from './screens/fuel/Foods';
import { RecipeEditor, Recipes } from './screens/fuel/Recipes';
import { RecipeView } from './screens/fuel/RecipeView';
import { Plan } from './screens/fuel/Plan';
import { Grocery } from './screens/fuel/Grocery';
import { Fits } from './screens/fuel/Fits';
import { TrainLayout } from './screens/train/TrainLayout';
import { TrainToday } from './screens/train/TrainToday';
import { Routines } from './screens/train/Routines';
import { RoutineEditor } from './screens/train/RoutineEditor';
import { WorkoutLogger } from './screens/train/WorkoutLogger';
import { HistoryList, WorkoutDetail } from './screens/train/History';
import { ExerciseDetail, ExerciseLibrary } from './screens/train/Exercises';
import { Progress } from './screens/Progress';
import { Milestones } from './screens/milestones/Milestones';
import { Settings, SettingsPage } from './screens/Settings';
import { Welcome } from './screens/Welcome';
import { SignIn } from './screens/SignIn';
import { Terms } from './screens/Terms';
import { Me } from './screens/me/Me';
import { People, PersonCard } from './screens/social/People';
import { Feed } from './screens/social/Feed';
import { AdminReports } from './screens/social/AdminReports';
import { RecapPage } from './screens/recap/Recap';
import { Notifications } from './screens/notify/Notifications';
import { useReminderSync } from './notify/useReminderSync';
import { useSyncStatus } from './sync/controller';

export function App() {
  useApplyPreferences();
  useReminderSync();
  const profile = useProfile();
  const { hasAccount } = useSyncStatus();
  const { pathname, state } = useLocation();
  // Set when setup has just saved a profile, so the redirect below cannot race the database update.
  const justSetUp = (state as { setupDone?: boolean } | null)?.setupDone === true;

  // A BBR account is required; there is no way to skip it. The terms stay readable before signing in.
  if (!hasAccount) {
    if (pathname === '/terms') return <Terms />;
    return pathname === '/signin' ? <SignIn /> : <Navigate to="/signin" replace />;
  }
  if (pathname === '/signin') return <Navigate to="/home" replace />;
  if (pathname === '/terms') return <Terms />;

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
        <Route path="/train/workout" element={<WorkoutLogger />} />
        <Route path="/train" element={<TrainLayout />}>
          <Route index element={<TrainToday />} />
          <Route path="routines" element={<Routines />} />
          <Route path="routines/:id" element={<RoutineEditor />} />
          <Route path="exercises" element={<ExerciseLibrary />} />
          <Route path="exercises/:id" element={<ExerciseDetail />} />
          <Route path="history" element={<HistoryList />} />
          <Route path="history/:id" element={<WorkoutDetail />} />
        </Route>
        <Route path="/fuel/add" element={<AddFood />} />
        <Route path="/fuel" element={<FuelLayout />}>
          <Route index element={<Diary />} />
          <Route path="foods" element={<Foods />} />
          <Route path="foods/:id" element={<FoodForm />} />
          <Route path="recipes" element={<Recipes />} />
          <Route path="recipes/new" element={<RecipeEditor />} />
          <Route path="recipes/:id" element={<RecipeView />} />
          <Route path="recipes/:id/edit" element={<RecipeEditor />} />
          <Route path="plan" element={<Plan />} />
          <Route path="grocery" element={<Grocery />} />
          <Route path="fits" element={<Fits />} />
        </Route>
        <Route path="/progress/*" element={<Progress />} />
        <Route path="/milestones" element={<Milestones />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/recap" element={<RecapPage />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/:section" element={<SettingsPage />} />
        <Route path="/me" element={<Me />} />
        <Route path="/feed" element={<Feed />} />
        <Route path="/admin/reports" element={<AdminReports />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/people" element={<People />} />
        <Route path="/people/:username" element={<PersonCard />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
