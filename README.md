# Built Beyond Reps (BBR)

Train • Fuel • Recover • Evolve

A personal fitness app for training, nutrition, progress and recovery. It starts as an installable web app for one user; iOS and Android come later.

- Planning package: `docs/planning/`
- Decisions and release plan: `docs/DECISIONS.md`
- Approved key-screen wireframes: `docs/wireframes-key-screens.html`
- Approved logo: `assets/logos/BBR_Primary_Logo.png` (use exactly as supplied)

## Run it

Requires Node 22.

```sh
npm install
npm run dev        # local dev server
npm test           # unit and screen tests
npm run build      # production build with offline support (PWA)
npm run preview    # serve the production build
```

Data is stored in the browser (IndexedDB) on each device. Export a JSON backup from Settings. Cloud sync arrives in a later release.

## Structure

- `src/domain` framework-free logic (targets, units, trends), reusable by a future mobile app
- `src/data` on-device database and queries
- `src/components`, `src/screens` UI; screen IDs in comments match the UI/UX spec
- `src/styles/tokens.css` design tokens for dark, light and high-contrast themes
