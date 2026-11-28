import { Link } from 'react-router-dom';

export function ComingSoon({ title, release, items }: { title: string; release: string; items: string[] }) {
  return (
    <section className="card stack" aria-labelledby="cs-title" style={{ maxWidth: 640 }}>
      <h2 id="cs-title">{title}</h2>
      <p className="muted">Arrives in {release}:</p>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <Link to="/home" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>Back to Today</Link>
    </section>
  );
}

export const Train = () => (
  <ComingSoon title="Training" release="v0.2" items={['Routines with supersets, drop sets and warmups', 'Exercise library and custom exercises', 'Workout logger with rest timer, works offline', 'History, personal records and progression suggestions']} />
);

export const Fuel = () => (
  <ComingSoon title="Food diary" release="v0.3, with Kitchen in v0.4" items={['Daily diary against your training and rest day targets', 'Food search with source labels (USDA, Open Food Facts, your own foods)', 'Barcode scanning and custom foods', 'Recipes, meal plans and grocery lists (v0.4)']} />
);

export const Calendar = () => (
  <ComingSoon title="Calendar" release="v0.2 onward" items={['Scheduled workouts and rest days', 'Meal prep and supplements', 'Measurements and reminders']} />
);

export const NotFound = () => (
  <section className="card stack" style={{ maxWidth: 480 }}>
    <h2>Page not found</h2>
    <p className="muted">That address doesn't exist in BBR.</p>
    <Link to="/home" className="btn" style={{ alignSelf: 'flex-start' }}>Go to Today</Link>
  </section>
);
