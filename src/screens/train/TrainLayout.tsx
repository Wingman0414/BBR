import { NavLink, Outlet } from 'react-router-dom';
import './train.css';

export function TrainLayout() {
  return (
    <div>
      <nav className="segmented train-nav" aria-label="Train">
        <NavLink to="/train" end>Today</NavLink>
        <NavLink to="/train/routines">Routines</NavLink>
        <NavLink to="/train/exercises">Exercises</NavLink>
        <NavLink to="/train/history">History</NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
