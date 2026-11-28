# Master game plan
## Vision
A commercial iOS and Android fitness ecosystem connecting training, nutrition, meal planning, progress, recovery, coaching and community for beginners through experienced athletes. Free core tracking with optional paid advanced services. Design everything before coding.

## Product systems
| System | Planned scope |
|---|---|
| Accounts and onboarding | Authentication, profile, units, goals, training experience, restrictions, preferences, consent, editable targets |
| Home | Customizable daily dashboard, quick logging, reminders, morning rundown, calendar |
| BBR Train | Unlimited routines, exercise library with licensed demonstrations, gym equipment profiles, substitutions, sets/reps/weight, RPE/RIR, warmups, supersets, drop sets, timed exercises, cardio, rest timers, history, PRs, progression, offline workouts |
| BBR Fuel | Calories, protein, carbs, fats, fiber, micronutrients, custom meal groups, serving conversions, search, barcode, manual foods, favorites, recurring meals, photo and voice logging, training/rest day targets, source provenance and missing nutrient handling |
| BBR Kitchen | Cookbook, recipe import, serving scaling, meal plans, remaining macro meal finder, dietary exclusions, allergies, pantry, grocery lists and budgets |
| BBR Progress | Weight trends, measurements, estimated body composition, private photos, comparisons, strength analytics, PDF/CSV export |
| BBR Recover | Sleep, activity, soreness, fatigue, stress, energy, hydration, supplements, explainable readiness estimates and missing-data states |
| BBR Coach | Unified permission-based AI, workout generation, exercise alternatives, nutrition and meal suggestions, weekly reviews, voice commands, schedule proposals, user-approved changes |
| Calendar | Recurring workouts, meals, prep, supplements, rest, measurements, notifications and rescheduling |
| BBR Connect | Optional profiles, friends, following, feed, sharing, groups, messaging, accountability, reporting and blocking; private health data by default |
| Achievements | Personal records, healthy consistency, milestones, rest-day recognition; no extreme weight-loss or overtraining incentives |
| BBR Sync | HealthKit, Health Connect, Apple Watch, Wear OS, deduplicated records; other wearable vendors subject to API access |
| BBR Pro | Entitlements, subscriptions, restore purchases, transparent usage limits |
| Administration | Content verification, moderation, support, audit logs, operational analytics |

## Proposed navigation
Five tabs: Home, Train, Fuel, Progress, Coach. Kitchen inside Fuel; Recover inside Progress; Community and profile accessible via header. Active workout should remain accessible during navigation. Complete screen inventory and interaction design pending.

## Design phases (before coding)
1. Branding and product identity (partially complete)
2. Complete UI/UX and accessibility
3. Accounts and onboarding
4. Training
5. Nutrition and food database
6. Kitchen and groceries
7. Progress
8. Recovery and wellness
9. AI coach
10. Calendar and notifications
11. Community
12. Wearables
13. Achievements
14. Membership
15. Administration
16. Database architecture
17. Technical architecture and APIs
18. Security and privacy
19. Testing and release strategy
20. Consolidated master development package

## Proposed engineering stack
React Native, Expo, TypeScript, Expo Router, Supabase Auth/PostgreSQL/Storage, SQLite offline store, OpenAI API via backend, USDA FoodData Central and Open Food Facts, RevenueCat, HealthKit, Health Connect, SwiftUI watch companion, Kotlin Wear OS companion, Next.js admin, GitHub and error monitoring. Validate compatibility and licensing first. Prefer modular backend over premature microservices. Native wearable features may require custom builds and platform-specific code.

## Data and security design requirements
Define accounts, goals, training, equipment, nutrition, recipes, meal plans, wellness, progress, AI, calendar, social, wearable, billing and audit domains. Include ownership, row-level access controls, indexes, validation, unit conventions, versioning, time zones, migrations and deletion. Design offline sync with idempotency, conflict handling and device deduplication. Keep private media private, secrets server-side, encrypted transport, rate limits, backups, consent, export and deletion. Review applicable privacy laws and store policies before release.

## Proposed membership
Free: unlimited workouts and routines, exercise library, calories/macros/micronutrients, barcode scanning, custom recipes, measurements, hydration, basic charts, smartwatch support and community. Limited AI and meal planning. Pro: expanded AI/photo/voice logging, meal planning, adaptive nutrition, advanced analytics/recovery/customization. Proposed $7.99/month or $59.99/year; pricing and limits not approved, validate costs first.

## Implementation roadmap (only after design approval)
- v0.1 Foundation, accounts and navigation
- v0.2 Training
- v0.3 Nutrition
- v0.4 Kitchen and groceries
- v0.5 Progress, hydration and supplements
- v0.6 Recovery, sleep and activity
- v0.7 AI coach
- v0.8 Wearables
- v0.9 Community and achievements
- v0.10 Membership and administration
- v0.11 Closed beta
- v0.12 Public beta
- v1.0 Commercial release

Each release requires functional acceptance tests, regression tests, privacy checks and documented known issues. Establish security, moderation and consent foundations before exposing related features, even if the full administration UI arrives later.

## Decision registry
Approved: complete ecosystem, working name Built Beyond Reps, premium athletic intelligence, exact supplied logo, design-first approach. Proposed: navigation, module names, technology, pricing, detailed feature allocation and implementation sequence. Pending: trademark/domain/BBR clearance, detailed screens, schemas, APIs, data licensing, wearable access, AI cost model, audience age policy, legal requirements and release gates. This package is a planning baseline, not a finished engineering specification.
