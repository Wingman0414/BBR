import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useState, type ComponentType, type SVGProps } from 'react';
import { CalendarIcon, FeedIcon, FuelIcon, GearIcon, HomeIcon, PlusIcon, ProgressIcon, TrainIcon } from './Icons';
import { QuickLogSheet } from './QuickLogSheet';
import { OfflineBanner } from './OfflineBanner';
import { UpdatePrompt } from './UpdatePrompt';
import { ActiveWorkoutBar } from './ActiveWorkoutBar';
import { NotificationBell } from './NotificationBell';
import { useScrollFix } from './scrollFix';
import { useRestAlarm } from '../notify/useRestAlarm';
import logoUrl from '../assets/bbr-logo-header.webp';
import './AppShell.css';

interface Section {
  to: string;
  label: string;
  title: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  subs: string[];
}

export const SECTIONS: Section[] = [
  { to: '/home', label: 'Home', title: 'Today', Icon: HomeIcon, subs: [] },
  { to: '/train', label: 'Train', title: 'Train', Icon: TrainIcon, subs: ['Today', 'Routines', 'Exercises', 'History'] },
  { to: '/fuel', label: 'Fuel', title: 'Fuel', Icon: FuelIcon, subs: ['Diary', 'Kitchen'] },
  { to: '/progress', label: 'Progress', title: 'Progress', Icon: ProgressIcon, subs: ['Body', 'Photos', 'Strength', 'Recover'] },
];

const OTHER_TITLES: Record<string, string> = {
  '/calendar': 'Calendar',
  '/settings': 'Settings',
  '/people': 'People',
  '/feed': 'Feed',
  '/admin/reports': 'Reports',
  '/notifications': 'Notifications',
};

export function pageTitle(pathname: string): string {
  const section = SECTIONS.find((s) => pathname === s.to || pathname.startsWith(`${s.to}/`));
  if (section) return section.title;
  if (pathname.startsWith('/people/') || pathname === '/me') return 'Profile';
  if (pathname.startsWith('/settings/')) return 'Settings';
  return OTHER_TITLES[pathname] ?? 'BBR';
}

export function AppShell() {
  const { pathname } = useLocation();
  const [logOpen, setLogOpen] = useState(false);
  const title = pageTitle(pathname);
  useScrollFix();
  useRestAlarm();

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Sections">
        <div className="brand" aria-label="Built Beyond Reps">
          <span className="brand-mark">BBR</span>
        </div>
        <nav>
          <ul>
            {SECTIONS.map(({ to, label, Icon, subs }) => (
              <li key={to}>
                <NavLink to={to} className="side-link">
                  <Icon />
                  <span>{label}</span>
                </NavLink>
                {subs.length > 0 && <p className="side-subs">{subs.join(' · ')}</p>}
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div className="topbar-brand" aria-hidden="true"><img src={logoUrl} alt="" width={209} height={96} /></div>
          <h1 className="topbar-title">{title}</h1>
          <button type="button" className="btn log-btn" onClick={() => setLogOpen(true)} aria-haspopup="dialog" aria-label="Log">
            <PlusIcon width={18} height={18} /> <span className="log-text">Log</span>
          </button>
          <NavLink to="/feed" className="icon-btn" aria-label="Feed">
            <FeedIcon />
          </NavLink>
          <NotificationBell />
          <NavLink to="/calendar" className="icon-btn" aria-label="Calendar">
            <CalendarIcon />
          </NavLink>
          <NavLink to="/settings" className="icon-btn" aria-label="Settings">
            <GearIcon />
          </NavLink>
          <NavLink to="/me" className="icon-btn avatar" aria-label="My profile">
            <span aria-hidden="true">Me</span>
          </NavLink>
        </header>
        <OfflineBanner />
        <main id="main" className="content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Sections">
        {SECTIONS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className="bottom-link">
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <ActiveWorkoutBar />
      <QuickLogSheet open={logOpen} onClose={() => setLogOpen(false)} />
      <UpdatePrompt />
    </div>
  );
}
