import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import './fuel.css';

export function FuelLayout() {
  const { pathname } = useLocation();
  // The grocery list belongs to the plan, so Plan stays highlighted there.
  const inPlan = pathname.startsWith('/fuel/plan') || pathname.startsWith('/fuel/grocery');
  return (
    <div>
      <nav className="segmented sub-nav" aria-label="Fuel">
        <NavLink to="/fuel" end>Diary</NavLink>
        <Link to="/fuel/plan" aria-current={inPlan ? 'page' : undefined}>Plan</Link>
        <NavLink to="/fuel/recipes">Recipes</NavLink>
        <NavLink to="/fuel/foods">My foods</NavLink>
      </nav>
      <Outlet />
    </div>
  );
}
