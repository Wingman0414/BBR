import { NavLink, Outlet } from 'react-router-dom';
import './fuel.css';

export function FuelLayout() {
  return (
    <div>
      <nav className="segmented sub-nav" aria-label="Fuel">
        <NavLink to="/fuel" end>Diary</NavLink>
        <NavLink to="/fuel/recipes">Recipes</NavLink>
        <NavLink to="/fuel/foods">My foods</NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
