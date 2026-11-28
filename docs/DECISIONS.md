# Decision registry

Source of truth for product decisions. The full UI/UX specification (screen inventory with IDs, flows, accessibility and visual system) lives in the shared doc "BBR UI/UX Specification v0.1": https://claude.ai/artifact/DLmRKeMSCXnsdJhDMhgE1F. Approved key-screen wireframes: `docs/wireframes-key-screens.html`.

## Approved

| Decision | Date | By |
| --- | --- | --- |
| Complete ecosystem; working name Built Beyond Reps (BBR) | planning package | alex |
| Positioning: premium athletic intelligence | planning package | alex |
| Exact supplied primary logo (`assets/logos/BBR_Primary_Logo.png`), unaltered | planning package | alex |
| Independent design, inspired by Hevy and Cronometer functionality only | planning package | alex |
| Web first: personal, single-user web app before iOS/Android | 2026-11-28 | alex |
| Wireframes of Home, workout logger, food diary, food search, Progress | 2026-11-28 | alex |
| Start Web v1 implementation | 2026-11-28 | alex |
| D1 Installable PWA with offline logging | 2026-11-28 | alex (accepted recommendation) |
| D2 Dark theme default, light and high-contrast themes included | 2026-11-28 | alex (accepted recommendation) |
| D3 Web v1 navigation: Home, Train, Fuel, Progress; Coach added when AI is built | 2026-11-28 | alex (accepted recommendation) |
| D4 No age gate for the personal build; 18+ before any public release | 2026-11-28 | alex (accepted recommendation) |
| D5 Phone and laptop responsive, English, metric and imperial units | 2026-11-28 | alex (accepted recommendation) |
| D6 Private cloud account with on-device offline copy | 2026-11-28 | alex (accepted recommendation) |
| Food data: built-in USDA FoodData Central SR Legacy list (public domain, built by GitHub Actions, no key in the app) plus Open Food Facts barcode lookups (ODbL, credited) | 2026-11-28 | alex |
| Meal prep recipes pulled forward from v0.4 into v0.3 | 2026-11-28 | alex |
| Goals are multi-select (e.g. lose fat + performance); training and rest day calories kept as close as safely possible (100 kcal apart) | 2026-11-28 | alex |

## Proposed (not yet approved)

- Web stack: Vite, React, TypeScript, React Router, IndexedDB (Dexie) on device, Vitest. Domain logic kept framework-free in `src/domain` so a later React Native app can reuse it.
- Cloud sync provider: Supabase (from the package's proposed stack). Needs alex's Supabase account; not connected yet. Until then data stays on the device and can be exported.
- Safety limits: weight loss capped at 1% of body weight per week, gain at 0.5%, calorie floor 1,200 kcal (to confirm in the nutrition phase).
- Training rules (v0.2), to confirm in use:
  - Exercise library: 65 BBR-written entries (names, muscles, equipment, short cues), no third-party text or media; custom exercises allowed.
  - One workout runs at a time; every edit is saved as you go; unticked sets are dropped on finish.
  - Records (estimated 1RM by Epley on sets of 12 reps or fewer, heaviest weight, most reps, longest time) only after a first session with the exercise; warm-ups never count.
  - Progression is a suggestion only: +2.5 kg / 5 lb when every planned working set reached the top of its rep range. It changes a routine only when alex taps "Use in routine".
  - Set rows follow alex's reference layout (Set · Previous · weight · reps · done), with Rest and Note chips and a ⋮ menu, in BBR's own styling and without third-party exercise images. Reps can be a number or a range (8-12). Cardio is logged as distance and time (e.g. 0.5 mi in 10:00).
  - Swaps suggest exercises for the same muscle that fit the equipment chosen in setup.
  - Rest timer starts when a set is ticked (after the last exercise of a superset round), with ±15 s and skip, a beep and vibration where the browser allows.
- Fuel rules (v0.3), to confirm in use:
  - A day uses training-day targets when a workout is logged or running that day, otherwise rest-day targets; alex can override per day.
  - Diary entries keep a copy of their nutrients, so editing or deleting a food never changes past days.
  - Custom foods are entered from the nutrition label per serving; with a serving weight they can also be logged in grams. A warning (not a block) appears when calories and macros disagree by more than 20% and 40 kcal.
  - Recipes: ingredients are entered for the whole batch (raw or dry weights); the batch is split into portions, and an optional cooked batch weight allows logging any weighed amount. Saving a recipe refreshes its loggable food; past entries keep their numbers.
  - Every food shows its source (Your food, USDA, Open Food Facts).
- Module names, membership tiers and pricing (deferred for the personal build).

## Unresolved

- Trademark, domain and BBR name clearance.
- Simplified logo variants (app icon, favicon, header mark, light-background version). The app uses a plain "BBR" text mark as a placeholder.
- Exercise media licensing. (Food data licensing resolved: USDA public domain; Open Food Facts ODbL with attribution. Before any public release, review ODbL share-alike for stored Open Food Facts entries.)
- AI provider and cost model.

## Release plan (Web v1)

| Release | Scope |
| --- | --- |
| v0.1 | Foundation: app shell, navigation, themes, onboarding and targets, Home, quick log (water, weight), settings, data export, PWA |
| v0.2 | Train: routines, exercise library, workout logger, rest timer, history, PRs |
| v0.3 | Fuel: food diary, food search, custom foods, barcode |
| v0.4 | Kitchen: meal plan, grocery list (recipes moved into v0.3) |
| v0.5 | Progress and Recover: weight trend, measurements, photos, check-in, readiness |
| v0.6 | Cloud account and sync |
