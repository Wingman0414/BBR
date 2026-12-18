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
| Cloud sync on Supabase: new free project "bbr" (US East, Ohio) in alex's partharvesters organization | 2026-11-28 | alex |
| v0.6.1 additions: Home readiness card and "What fits?" meal finder | 2026-11-28 | alex |
| v0.7g Vitamins and minerals in the Fuel diary, and an app icon made from the primary logo | 2026-11-28 | alex |
| v0.8 set: Hevy workout import, saved meals and quick add, goal weight projection, milestones, CSV export ("i like them all") | 2026-11-29 | alex |
| v0.8f: quick exercise swap, ghost mode (beat last time) and the muscle balance map ("lets do number 3, 5. 7") | 2026-11-29 | alex |
| v0.8g: muscle map on Home, one day at a time ("Can we add the muscle balance on the home for each day to show what we worked out") | 2026-11-29 | alex |
| v0.8h: Me opens your profile; Settings becomes a grouped menu with Notifications inside ("when you click me I want it to go to your profile not the settings we need a settings and put the notifications in there") | 2026-11-29 | alex |
| v0.8i: color scheme picker with six schemes, Electric Teal default ("lets go with all 6") | 2026-11-29 | alex |
| v0.8j: water goal you can set (for example one gallon) and water in the food diary ("it says of 101oz thats not even a gallon and when i add water it never adds it to my diary") | 2026-11-29 | alex |
| v0.8k: choice of rest alarm sounds ("can we have different alarm sounds") | 2026-11-29 | alex |
| v0.8l: glow look across the app, from the "BBR glow drafts" mock-ups ("i really love this design style", "oh i fucking looooove that") | 2026-11-29 | alex |
| v0.8m: glow look closer to alex's reference images ("i dont think it looks enough like what i sent") | 2026-11-30 | alex |
| v0.8n: workout screen, Fuel and recovery card rebuilt in the reference layout ("Yes", "i want everything to match the new layouts") | 2026-11-30 | alex |
| v0.8o: the muscle filter in the exercise picker and Exercises tab shows only exercises whose main muscle it is ("when i choose a muscle i want it to only show for those muscles") | 2026-11-30 | alex |
| v0.8p: Home "Muscles worked" counts and shades only muscles trained directly; helper muscles are named apart and only faintly tinted ("I skipped my core ... it shows I did my core") | 2026-11-30 | alex |
| v0.8q: the rest alarm plays on any screen of the app (not only the workout screen) and wakes iPhone sound that was paused ("the alarm didnt sound after every rest") | 2026-11-30 | alex |
| v0.8r: icons redrawn in the style of alex's reference images (barbell with plates, fork and knife, house, rising bars, calendar, three people, checklist clipboard); drawn from scratch as vectors ("any way we can use these") | 2026-11-30 | alex |
| v0.8s: Fuel diary in the layout of alex's mockup, kept in the dark glow look: calorie ring with tinted macro tiles (Protein, Carbs, Fat, Fiber), meal rows with an icon, tagline, kcal and Add food pill, and a water card with − / drink size / +. Food photos and the repeated nutrition strip from the mockup are left out ("i want my meal page to look like this") | 2026-11-30 | alex |
| v0.8t: Vitamins and minerals card gets a capsule icon, a one-line status and a Show/Hide pill, matching the meal rows ("can we make a pill for vitamins and minerals") | 2026-11-30 | alex |
| v0.8u: Sign out button at the bottom of the Settings menu (Me › Settings), with a confirm; it was only inside Account and sync ("theres no way for me to log out") | 2026-11-30 | alex |
| v0.8v: Home cards get tinted icon badges before their titles (recap, workout, muscles, fuel, water, weight, readiness, milestones) ("Should we do icons for these as well?") | 2026-11-30 | alex |
| v0.8w: Muscles worked badge is a close crop of the body map's chest, shoulders and abs, not lit up ("actually i dont want them lit up i just want the body") | 2026-11-30 | alex |
| v0.8x: Recipe builder can add an ingredient by scanning or typing its barcode, using the same scanner as Log food; scanned products are kept for offline use ("when building a recipe wouldn't it be smart to be able to scan a barcode?") | 2026-12-02 | alex |
| v0.8y: Saved meal sheet shows full nutrition (macros with fiber, sugar, saturated fat, sodium, and any vitamins and minerals) and, for your recipes, the ingredients in that amount ("When clicking the meal I want it to show me all the info") | 2026-12-02 | alex |
| v0.8z: Home water card uses the − / drink size / + control; drink size is a picker (4 to 40 fl oz, or 100 ml to 1 L) and is remembered; the goal is a link to Goals and targets ("would it be smart to be able to choose other fl oz other than 8", "Nice let's do it") | 2026-12-02 | alex |
| v0.9a: Settings moved out of Me to a gear button in the top bar ("I don't want settings under me I want the gear at the top") | 2026-12-02 | alex |
| v0.9b: Water drink size shows as a tinted pill with a down arrow so it reads as tappable ("we need a way for people to know to click the 8oz") | 2026-12-02 | alex |
| v0.9c: Forgot password and password reset on the sign-in page: Supabase emails a reset link back to the sign-in page, where you choose a new password (typed twice, at least 10 characters) and are signed in ("we need a forgot password and password reset") | 2026-12-02 | alex |
| v0.9d: Water card fits narrow columns on a computer (wraps by the card's own width) (alex's screenshot of the squished card) | 2026-12-02 | alex |
| v0.9e: Estimated 1RM removed everywhere ("i dont want the est. 1RM on anything"). Bests, charts and profile featured lifts show the heaviest weight; personal records and PR badges for weighted lifts are heavier weight or more reps in a set; older featured lifts that held an estimated 1RM are hidden until picked again. Replaces the estimated 1RM in earlier approved rows | 2026-12-02 | alex |
| v0.9f: Paste a plan into a routine: paste a table or list (for example from ChatGPT), BBR reads exercise, sets and reps on the device, matches each line to the exercise list as a best guess you check, and makes your own exercise when there is no sure match. Screenshots are not read (alex chose "Paste text" on 2 Dec 2026) | 2026-12-02 | alex |
| v0.9g: Reorder exercises by press-and-hold and drag (touch and mouse) in the routine editor and the live workout, replacing Move up / Move down in the exercise menu. Holding a card header (or dragging its grip) folds all cards to their headers while you drag; the grip also moves with the arrow keys ("instead of moving up and down i want to click hold and drag") | 2026-12-02 | alex |
| v0.9h: Paste a recipe into the recipe builder: paste a recipe as text (from a website, a note or a chat). BBR reads the ingredient lines on the device (amounts like 1 1/2, ½, 2-3; g, kg, oz, lb, ml, l, cups, tbsp, tsp, pinch; counts like 3 eggs, 3 cloves garlic, 1 large onion; pack sizes like 1 (15 oz) can), matches each to your foods and the USDA list, and turns the amount into one of the food's portions or grams. Every match and amount is a best guess you check before adding; lines with no amount or no match start as skipped; lines where only some words matched or the amount could not be converted are marked Check. The pasted name, servings and steps fill the recipe name, portions and notes only when those are still empty. Web links and files are not read (alex chose "Paste text only" on 2 Dec 2026) ("possibly importing recipes and pasting recipes like we do the workouts") | 2026-12-02 | alex |
| v0.9i: Recipe page to cook from: tapping a saved recipe opens a page with its ingredients to tick off (amounts for half, 1, 2 or 3 batches) and numbered steps you can tap as done; "Cook step by step" shows the ingredients first, then one step at a time in large text with Back and Next, and keeps the screen on where the browser allows. Recipes get a Steps field (one step per line; pasted steps go there instead of Notes). Editing moves to the Edit button. Steps sync with the recipe; ticks are not saved ("with saved recipes maybe have a section that has the actual recipe with the ingredients to follow step by step") | 2026-12-02 | alex |
| v0.9j: View past days on Home (HM-06): tap a day in the Home week strip, or step with ‹ ›, to see Home for that day: the workout logged (or the plan, for a later day), muscles worked, fuel against that day's target, water, the 7-day weight average up to that day, and that day's check-in. Today button goes back. Log food, Scan and water add to the day you are looking at. The weekly recap shows on today only. The week strip no longer opens the calendar; a Calendar link next to the date does ("is there a way to go back each day and see all this… just like it is") | 2026-12-03 | alex |
| v0.9k: Calendar day in full: under the calendar and its day summary, the picked day shows the same cards as Home for that day (workout, muscles worked, fuel ring and macros, water, 7-day weight average, readiness), with an Open on Home link ("I also want it here kinda like how diary is") | 2026-12-03 | alex |
| v0.9l: A logged recipe has Edit ingredients: change how much of each ingredient you had, or leave one out, for that diary entry only; the entry's numbers become the sum of its ingredients and the saved recipe is unchanged (alex chose "A logged recipe or meal", 17 Dec 2026). Saved meals already log each food separately, so each is edited on its own | 2026-12-17 | alex |
| v0.9m: A rest time changed during a workout is kept in its routine when the workout is finished, so the next session starts with it ("ill adjust my rest from 2 min to 45 sec. and itll reset at 2 minutes the next time") | 2026-12-17 | alex |
| v0.9n: The Log set button follows the exercise you last ticked a set in (and alternates in a superset), so an exercise you skipped comes up again only after the rest are done ("if i click the log set button it go the the exercise i skipped not the one im on") | 2026-12-18 | alex |
| App icon and favicon: option D, the whole primary logo centred on a black square, pixels unchanged (alex first picked C, then changed to D) (`public/icons`, `public/apple-touch-icon.png`, `public/favicon.png`) | 2026-11-28 | alex |
| BBR Connect (social): open sign-up, anyone with a BBR account can search members and send follow requests; followers must be accepted; only workouts you choose to share are visible (proposal "BBR Connect: social feed proposal") | 2026-11-28 | alex |
| A BBR account is required to use the app; there is no skip. Signed-in devices keep working offline | 2026-11-28 | alex |
| v0.7e Notifications: in-app notifications for likes, comments and follow requests; optional morning "Today: <routine>" reminder; rest timer alarm with sound in the app and a push notification when the phone is locked or the app is closed | 2026-11-28 | alex |
| Goals are multi-select (e.g. lose fat + performance); training and rest day calories kept as close as safely possible (100 kcal apart) | 2026-11-28 | alex |

## Proposed (not yet approved)

- Web stack: Vite, React, TypeScript, React Router, IndexedDB (Dexie) on device, Vitest. Domain logic kept framework-free in `src/domain` so a later React Native app can reuse it.
- Safety limits: weight loss capped at 1% of body weight per week, gain at 0.5%, calorie floor 1,200 kcal (to confirm in the nutrition phase).
- Training rules (v0.2), to confirm in use:
  - Exercise library: 439 BBR-written entries (48 chest, 26 lats, 25 upper back, 6 lower back, 40 shoulders, 34 biceps, 25 triceps, 6 forearms, 53 quads, 12 hamstrings, 29 glutes, 2 abductors, 2 adductors, 12 calves, 46 core/abs, 4 neck, 45 full body and 24 cardio; neck, lats, upper back, lower back, abductors and adductors are their own muscle groups, and older custom exercises saved as 'back' count for every back group; added 2026-11-28 from alex's lists; names only, no third-party images) (names, muscles, equipment, short cues), no third-party text or media; custom exercises allowed.
  - Exercise catalog (added 2 Dec 2026 on alex's request, from an exercise-name list alex supplied, an illustration catalog with no images included): about 4,300 more exercises, for about 4,740 in all. Only movement names are used, rewritten in BBR's style ("Front squat (kettlebell)"); male and female versions of a move are one exercise; moves already in the library were skipped. Main and secondary muscles, equipment and how sets are measured are BBR's own mapping, from the list's muscle columns where given and otherwise from the movement (and from similar moves in the list). About 530 have no secondary muscle, mostly stretches and isolation moves such as wrist curls. Stretching, yoga and mobility moves are timed. Your own exercises and the everyday hand-written list come first in search and swaps; long lists show 60 at a time with "Show more". No third-party images or descriptions. Adds about 65 kB (compressed) to the app download.
  - One workout runs at a time; every edit is saved as you go; unticked sets are dropped on finish.
  - Records (estimated 1RM by Epley on sets of 12 reps or fewer, heaviest weight, most reps, longest time) only after a first session with the exercise; warm-ups never count. (Superseded by v0.9e, 2 Dec 2026: no estimated 1RM anywhere; weighted lifts use heaviest weight and most reps.)
  - Progression is a suggestion only: +2.5 kg / 5 lb when every planned working set reached the top of its rep range. It changes a routine only when alex taps "Use in routine".
  - Lift progress charts (alex 28 Nov 2026): each exercise page charts one point per session, with Est. 1RM (Epley, sets of 12 reps or fewer, labelled as an estimate), Best set (heaviest working set) and Volume (weight × reps) for weighted lifts; most and total reps for bodyweight; longest set or distance for timed and cardio. Warm-ups and unticked sets never count. Ranges 3M, 6M, 1Y, All. (Superseded by v0.9e, 2 Dec 2026: no estimated 1RM anywhere; weighted lifts use heaviest weight and most reps.)
  - Next-weight suggestions in the logger (alex 28 Nov 2026): each weighted exercise shows last session's heaviest working set and a suggestion from the same double-progression rule (+2.5 kg / 5 lb when every planned working set hit the top of the range, otherwise stay at that weight). Weights change only when alex taps "Use"; the suggestion can be hidden and disappears once a working set is ticked.
  - Set rows follow alex's reference layout (Set · Previous · weight · reps · done), with Rest and Note chips and a ⋮ menu, in BBR's own styling and without third-party exercise images. Reps can be a number or a range (8-12). Cardio is logged as distance and time (e.g. 0.5 mi in 10:00).
  - Swaps suggest exercises for the same muscle that fit the equipment chosen in setup.
  - Rest timer starts when a set is ticked (after the last exercise of a superset round), with ±15 s and skip, a beep and vibration where the browser allows.
- Fuel rules (v0.3), to confirm in use:
  - A day uses training-day targets when a workout is logged or running that day, otherwise rest-day targets; alex can override per day.
  - Diary entries keep a copy of their nutrients, so editing or deleting a food never changes past days.
  - Custom foods are entered from the nutrition label per serving; with a serving weight they can also be logged in grams. A warning (not a block) appears when calories and macros disagree by more than 20% and 40 kcal.
  - Recipes: ingredients are entered for the whole batch (raw or dry weights); the batch is split into portions, and an optional cooked batch weight allows logging any weighed amount. Saving a recipe refreshes its loggable food; past entries keep their numbers.
  - Every food shows its source (Your food, USDA, Open Food Facts).
- Kitchen rules (v0.4), to confirm in use:
  - Meal plan is a Monday-first week under Fuel → Plan. Any food or recipe can be planned for a day and meal; days show planned calories and macros against that day's training or rest target.
  - Planning never counts as eating. Planned items go into the diary only when alex taps "Log to diary" (on the plan or on the diary's meal card), for today or earlier days. An item stays marked "In diary" only while its diary entry exists.
  - Planned items follow the current food or recipe, so editing a recipe updates the plan. If the food is deleted or now uses a different unit, the numbers from when it was planned are used.
  - "Repeat this day" copies a day's plan onto chosen days this week or next, adding to what is already there.
  - Grocery list is built from the week's plan: recipes are split into their ingredients (raw or dry weights as entered), the same food is merged, and amounts show in metric with an approximate imperial figure. Recipes round up to whole batches by default (meal prep cooks the whole pot), with an "Exact portions" option. Amounts are not package sizes. A recipe whose amount cannot be worked out is listed as "Check", never guessed.
  - Ticks and typed-in items are kept per week. "Copy list" copies what is still unticked as plain text.
  - Not in v0.4 (later Kitchen work, needs approval): pantry, budgets and prices, store aisles, recipe import from web links or files (pasting recipe text was approved as v0.9h), dietary exclusion filtering, and a remaining-macros meal finder.
- Progress and Recover rules (v0.5), to confirm in use:
  - Progress has four views: Body, Photos, Strength, Recover.
  - Weight chart: daily weigh-ins as dots and the 7-day average as a line on one axis, with 1M / 3M / 6M / 1Y / All ranges and a hover or touch readout. The weigh-in list is the table view.
  - Measurements: waist, hips, chest, neck, arm, thigh, calf, stored in cm and shown in cm or inches. Each site shows its latest value and the change over 4 weeks (or since the first entry). Entries outside 10–250 cm are rejected as likely typos. Measuring a site twice on one day keeps the later value.
  - Photos are stored only on this device (IndexedDB), are never uploaded, and are left out of data exports (the export notes how many were left out). They are resized to 1600 px and re-encoded, which drops camera metadata such as location. They are hidden behind "Show photos" on each visit. Two photos can be compared side by side. Deleting a photo asks first and cannot be undone. Delete all data removes them.
  - Daily check-in: sleep hours, plus sleep quality, energy, soreness and stress on 1–5 scales, with an optional note. Any day up to today can be edited.
  - Readiness is labelled as an estimate, 0–100, from the check-in only. Weights: sleep length 25, sleep quality 20, soreness 20, energy 20, stress 15. 7–10 h of sleep counts fully. It needs at least 3 answers and never guesses missing ones.
    - Bands: Ready 70+, Moderate 45–69, Low under 45.
    - Advice stays general: train as planned; let the first sets guide you; or consider a lighter session, a walk or rest.
    - Notes cover under 5 h of sleep and very high soreness. After three low days running, it suggests an easier week and talking to a health professional if unwell.
    - It shows "above/below your usual" once there are 7 check-ins in the last 4 weeks.
    - It never changes plans or targets.
  - Not in v0.5 (later, needs approval): body-fat estimates, training load in readiness, wearable sleep import, hydration and supplement tracking beyond the existing water log, and PDF export.
- Cloud sync rules (v0.6), to confirm in use:
  - Sign-in is with email and password, typed into the app, so it works inside the iPhone home-screen app. Supabase's built-in email can only send its standard templates (custom templates need your own email server). It sends only to members of the Supabase team, at a low hourly limit. A confirmation email is sent once, when the account is created. Password reset is done from the Supabase dashboard for now.
  - Single owner: once one account has confirmed its email, the server refuses any new sign-ups. (Lifted 4 Dec 2026: alex chose "Open sign-ups to anyone" so a friend can join; migration 0006. The 18+ and terms check stays. The privacy review under Unresolved is still open.)
  - Cloud storage is one private table, `bbr_records`. Each row holds one table name, one record id and the record as JSON. Row-level security limits every read and write to the signed-in user. Anonymous access is revoked. Only the publishable key is in the app; there are no server secrets.
  - Synced: profile and targets, logs, routines, workouts, foods, recipes, diary, plan, grocery list, measurements and check-ins. Not synced: progress photos and display settings, which stay on each device.
  - Sync runs when the app opens, every minute while it is open, 4 seconds after a change, when the device comes back online, and when the app is hidden. Offline edits are kept and sent later.
  - Conflicts: if a record changed on this device and in the cloud since the last sync, this device's version wins. On a device's first sync, the cloud copy wins.
  - Rows from different devices never clash, because each row gets a random id. Links between workouts and routines, and between plan items and diary entries, survive the trip.
  - Sign out keeps data on the device and in the cloud. "Delete cloud copy" erases the cloud records and signs out. "Delete all data" signs out first and keeps the cloud copy.
  - Free plan: a project pauses after a week with no use. Daily use keeps it awake.
  - Not in v0.6 (later, needs approval): end-to-end encryption of the cloud copy, photo backup, account deletion from inside the app (today it is done in the Supabase dashboard), and sharing.
- v0.6.1 rules (proposed by Claude, built on alex's go-ahead):
  - Home readiness card (HM-05) shows today's check-in score, band and one line of advice, labelled Estimate. With no check-in it offers a "30-second check-in" that opens Progress › Recover. It never changes the training plan.
  - "What fits?" (FD-10) suggests amounts of your own foods, recipes and recent foods that fit what is left of today's calories, favouring protein when protein is still needed. Amounts tried: ½, 1, 1½, 2 or 3 servings (or 100 g steps). It never suggests going past the calories left, and shows nothing below 120 kcal left, with a neutral message. Picking one opens the normal add sheet at that amount; nothing is logged until you confirm.
  - Not in v0.6.1 (later, needs approval): suggestions from the USDA list or foods never logged, combining two foods into a meal, and AI-written meal ideas.
- Calendar rules (v0.6.2, built on alex's go-ahead to a month view of training and food), to confirm in use:
  - Opened from the calendar button in the top bar or any day of the Home week strip. Monday-first month grid with previous and next month, and "Back to today".
  - Each day shows dots for a finished or running workout, food logged, planned meal items not yet in the diary, and a weigh-in, measurement or check-in. Every day reads out the same in full for screen readers, and arrow keys move between days.
  - Picking a day shows its workouts (linking to the summary), calories and protein against that day's training or rest target, planned items not yet logged, weigh-in, measurements and check-in readiness (labelled estimate), with links to the diary, meal plan and Progress.
  - The calendar is read-only: it never logs, moves or changes anything. Month totals count only days inside the month.
  - Not in v0.6.2 (later, needs approval): scheduling workouts on specific future dates (a repeating weekly plan was added later, see Weekly plan rules), reminders and notifications, supplements, recurring events, and drag-to-reschedule.
- Weekly plan rules (approved by alex on 28 Nov 2026 from the mockup), to confirm in use:
  - Train > Routines has a Weekly plan, Monday to Sunday. Tap a day to pick one of your own routines or Rest. Each day holds at most one routine; a routine can be on several days. Stored on each routine (`days`, 0 = Monday), so it syncs with no database change. Editing a routine keeps its days; duplicating one does not copy them. "Clear" removes the whole plan.
  - Home: on a planned day, "Today's workout" shows the routine, its first 3 exercises, Start and "Swap routine" (starts another routine without changing the plan). On a day left on Rest, "Recover today" says what's next and offers "Train anyway". A workout already running or finished today still takes priority. The week strip shows a filled dot for trained or planned days and a hollow dot for rest days; past days show what happened, not the plan.
  - Missed days don't carry over: each date shows what is planned for its own weekday.
  - With no plan set, Home keeps suggesting the routine done longest ago (the rotation).
  - Fuel: with "Match Fuel targets to the plan" on (the default, stored on the profile so it syncs), today and future planned days use the training-day target. Past days still follow what was logged. A manual Training or Rest choice in the diary still wins.
  - Calendar: today and future days show the planned routine as a hollow workout dot, and the day panel lists it (with Start on today).
- BBR Connect rules (v0.7), from the approved proposal, to confirm in use:
  - Never shared: body weight, measurements, photos, food diary, recipes, plans, targets, goals, check-ins and readiness. Shared workouts are copies taken when you tap Share.
  - Profile card: username (3–20 lowercase letters, numbers, underscores), display name, bio up to 160 characters; no profile pictures at first. Members can read profile cards; anonymous visitors cannot. "Show me in search" can be turned off; the card still opens from a link.
  - Search: username prefix or display name, at least 2 characters, at most 20 results, never yourself.
  - New accounts must confirm 18+ and accept the terms and privacy notice; the server refuses sign-ups without both (closes D4 for multi-user).
  - Delete account (Settings) removes the sign-in, cloud copy and profile on the server, and clears the device.
  - The single-owner sign-up lock stays on until v0.7c is done, the privacy review is closed, a custom email sender is connected (Supabase's built-in email reaches only team members) and a sign-up bot check (Cloudflare Turnstile or hCaptcha, set up in Supabase) is on.
  - Follows (v0.7b): a request starts as pending; only the person being followed can accept. Either person can end it at any time (unfollow, cancel, remove follower, decline), without a notice. Profile cards show follower and following counts, never the lists.
  - Sharing (v0.7b): from a finished workout's summary, "Share with followers" with an optional caption (up to 500 characters) and an "Allow comments" switch. The post holds name, date, duration, volume, working sets, done sets per exercise (type, weight, reps, time, distance) and new records. It never includes notes, effort, RPE, body weight, food or check-ins. "Update post" refreshes it; "Stop sharing" deletes it; deleting the workout offers to delete the post too (on by default). Sharing needs a connection (changed from the proposal's offline queue, to keep the first version simple).
  - Feed (v0.7b): Feed button in the top bar. Your posts and those of people you follow, newest first, 20 at a time. Follow requests show at the top and are answered under People. Likes (one per person) and comments (up to 500 characters). You can delete your own comments, and any comment on your posts.
  - Profile showcase (v0.7b, alex 28 Nov 2026): up to 3 training focus tags from a fixed list; up to 3 featured lifts the member picks from their own bests (estimated 1RM for weighted lifts, labelled as an estimate; otherwise reps, time or distance), stored as a copy and refreshed by picking again; training stats (workouts in total, this month, and a Monday-first weekly streak that rest days never break) shown only when "Show training stats" is on, which is off for profiles made before this and kept current when the Feed opens. Never on a profile: body weight, measurements, photos, food, targets, goals or training location. Profile pictures wait until reporting and moderation exist. (Superseded by v0.9e, 2 Dec 2026: no estimated 1RM anywhere; weighted lifts use heaviest weight and most reps.)
  - Safety (v0.7c):
    - Block (from a profile, with a confirm): ends any follow both ways. The blocked person can no longer find you, see your profile or posts, or follow you, and their likes and comments are hidden from you. Nobody is told. Unblock under People › Blocked.
    - Mute: keeps someone's posts out of your feed only; their profile still shows them. Private to you.
    - Report a post, comment or profile: Spam or ads, Harassment/hate/threats, Unsafe diet or training, Inappropriate, Something else, plus an optional note (up to 500 characters). One report per item per person. You can't report yourself.
    - Admins: the app owner (first confirmed account) is the only admin; more can be added only in the Supabase dashboard. Settings › BBR profile › Review reports lists open reports oldest first, with a short preview of the reported item and the reporter's username. Actions: Dismiss, Hide post/comment (the author still sees it, marked as hidden), Suspend account (profile and posts disappear for others; no posting, following, liking or commenting; logs unaffected), Lift suspension. Acting closes all open reports on that item. Admins never see private data, only reported items.
    - Spam limits per account: 20 posts, 30 comments, 300 likes and 50 follow requests an hour; 20 reports a day.
  - Later (needs approval): appeal flow for suspensions, profile pictures. (In-app notifications shipped in v0.7e.)
- Notification rules (v0.7e, built on alex's go-ahead), to confirm in use:
  - In-app notifications (bell in the top bar, NT-01): someone liked your workout (once per person per post, even after unliking and liking again), commented on it, asked to follow you, or accepted your request. The server creates them; members can only read, mark read and clear their own. Opening the list marks everything read. A deleted comment, a cancelled or declined request, or a deleted post removes its notification. A follow request disappears once accepted. Tapping a follow request opens People; others open the Feed.
  - Rest alarm in the app: three rising beeps and a vibration pattern when rest ends while BBR is open. The set tick unlocks sound on iPhone. "Rest alarm sound in the app" can be turned off per device. Safari on iPhone cannot vibrate, and the silent switch can mute the in-app sound.
  - Rest alarm when the phone is locked or the app is closed: a Web Push notification ("Rest is over", naming the next exercise) at the moment rest ends. The app schedules it when a set is ticked, moves it on ±15 s, and cancels it on Skip, Finish and Discard. When BBR is on screen 6 seconds before the end, the push is withdrawn so only the in-app alarm sounds; hiding the app or leaving the logger puts it back. On iPhone it needs BBR added to the Home Screen (iOS 16.4 or later) and alerts turned on in Settings. Its sound is the phone's notification sound.
  - A live countdown on the lock screen (an iOS Live Activity, as Hevy shows) is not possible for a web app. It waits for the native iPhone app.
  - Morning reminder: off by default; a time picked in Settings (07:00 by default). It reads "Today: <next routine in the rotation>" (or a general good-morning line with no routines). The app books the next 7 mornings whenever it opens or the next routine changes, so reminders stop after a week without opening BBR. When the weekly routine schedule ships, the reminder will use that day's scheduled routine.
  - Alerts per member: Rest is over (on), Likes, comments and follow requests (on), Morning reminder (off). Alerts are turned on per device. Social alerts are always also kept in the app.
  - Alert text holds only usernames, workout names and fixed wording. Comment text, body weight, food and check-ins never appear on the lock screen.
  - How it works: the app stores this device's push address (`push_devices`) and queued alerts (`push_queue`, rest and morning only, within 8 days, at most 300 waiting). Database triggers queue social alerts. A pg_cron job checks every 5 seconds and wakes the `bbr-push` Edge Function only when an alert is due. The function signs pushes with a VAPID key pair it creates on first use and stores in a table no member can read. No secret is in the app. Devices that turned notifications off are forgotten when the push service says so.
  - Cost: Web Push through Apple, Google and Mozilla is free. pg_cron and pg_net are included in the Supabase free plan. The function runs only when an alert is due (about 20 to 30 a workout), well inside the free plan's 500,000 function calls a month. Web Push library: `@negrel/webpush` (MIT).
  - Not in v0.7e (later, needs approval): email notifications, notification sounds of our own, quiet hours, per-post mute, grouping several likes into one alert, reminders for meal plans or check-ins, and a lock-screen countdown (native app).
- Plate calculator and weekly recap (v0.7f, built on alex's go-ahead 28 Nov 2026), to confirm in use:
  - Plate calculator (TR-11) opens from Train and from a weight exercise's set options in the logger, prefilled with that set's weight. It works in the user's units with real plate sizes: kg plates 25, 20, 15, 10, 5, 2.5, 1.25 and bars 20, 15, 10 kg or none; lb plates 45, 35, 25, 10, 5, 2.5 and bars 45, 35, 15 lb or none. Plates you don't have can be switched off; bar and plates are remembered on this device only. It assumes the same plates on both sides and uses the fewest plates. When a target can't be loaded exactly it shows the closest loads under and over, and from a set it can put either one into the set. It never changes a set unless tapped.
  - Weekly recap (RC-01) covers a Monday-first week: finished workouts, working-set volume (warm-ups left out) and the change from the week before, time and working sets, personal records (same rules as the workout summary, best of each kind per exercise), and average calories over days with food logged. A Home card shows it on Sunday (this week so far) and Monday (the week just ended); the full page is under Train › Weekly recap with previous and next weeks. Read-only, built on the device.
  - Sharing a recap (built 29 Nov 2026, after v0.7c/d): "Share with followers" on the recap page for any week with a workout, with caption and "Allow comments" like a workout. The post holds the week, number of workouts, training time, volume, working sets and new records. Average calories (one number, plus how many days were logged) are added only when "Include my average calories" is ticked for that post; the box starts unticked every time. Body weight, foods, meals, macros, notes and check-ins are never included. "Update post" refreshes it and "Stop sharing" deletes it. One post per week. Stored in the existing posts table (no database change); older app versions skip recap posts.
- Module names, membership tiers and pricing (deferred for the personal build).

- v0.7g rules (proposed by Claude, built on alex's go-ahead):
  - 12 nutrients: potassium, calcium, iron, magnesium, zinc, vitamins A (RAE), C, D, E, K, B12 and folate (DFE). Data from USDA SR Legacy (public domain), Open Food Facts where it reports them in grams (vitamin A and folate skipped because their basis is unreliable there), and four optional label fields on custom foods (vitamin D, calcium, iron, potassium).
  - Reference amounts: U.S. Dietary Reference Intakes for adults (RDA, or AI where no RDA), via NIH Office of Dietary Supplements, by sex and age from the profile. Sex not given uses the higher value; unknown age uses 19 to 50. Sodium is shown against the 2,300 mg limit.
  - Shown on the Diary in a collapsed card, labelled Estimate, with how many of the day's foods have data. Foods without data count as 0, so totals are a floor. No deficiency warnings, no supplement advice; pregnancy and breastfeeding are noted as different.
  - Entries logged before this release keep their old snapshot (no vitamins or minerals).
  - Not in v0.7g (later, needs approval): weekly averages, custom micronutrient targets, more nutrients (B vitamins, selenium, omega-3), and upper-limit warnings.

- v0.8a Hevy import rules (proposed by Claude, built on alex's go-ahead):
  - Reads the user's own CSV from Hevy's "Export workouts" (pounds or kilograms, miles or km), on the device only. Nothing is uploaded except through normal sync of the resulting workouts.
  - Exercise names are matched to the BBR library; the user reviews unmatched ones and picks a BBR exercise or creates a custom one (main muscle "full body" or "cardio", editable later).
  - Set types: warm-up and drop sets keep their type; failure sets count as working sets. RPE, notes and supersets are kept.
  - Workouts with the same start time as one already in BBR are skipped, so importing the same file twice is safe. Each import can be undone as a whole from Settings (two taps); custom exercises it created are kept.
  - Imported workouts are never shared to the feed automatically.
  - Only the file format is used; no Hevy content, branding or exercise data is copied.
  - Not in v0.8a (later, needs approval): importing Hevy routines or measurements, Strong or other apps' formats, and direct account connections.
- v0.8b Saved meals and quick add rules (proposed by Claude, built on alex's go-ahead):
  - "Save as meal" under any logged meal in the Diary keeps a named copy of those foods and amounts (a snapshot, like diary entries). Add food › Meals logs it to any meal, with items you can untick. Saved meals sync; deleting one can be undone.
  - Quick add logs calories, with optional protein, carbs and fat, and an optional name, without a food. It does not appear in Recent. A note shows if the macros add up to far more than the calories.
  - Diary only for now: the meal plan keeps using single foods.
  - Not in v0.8b (later, needs approval): editing a saved meal's items, planning saved meals, and quick add for micronutrients.
- v0.8c Goal weight rules (proposed by Claude, built on alex's go-ahead):
  - Optional goal weight on Progress › Body, stored on the profile (synced). It does not change calorie targets; those still come from setup.
  - A goal below a BMI of 18.5 for the user's height is not saved; the message suggests a doctor or dietitian. Without a height, only a 30–300 kg range check applies.
  - Projection: the 7-day average's change over the last 4 weeks, carried forward in a straight line, labelled Estimate. No date when the trend is flat, moving away from the goal, has under 2 weeks of data, or would take over 2 years.
  - If the current trend is faster than the app's safety pace (1% of body weight a week loss, 0.5% gain), a gentle note says so. No praise for fast loss.
  - The weight chart shows a dashed goal line when the goal is near the data; Home shows how far there is to go.
  - Not in v0.8c (later, needs approval): goal body-fat or measurements, retuning targets from the goal, and milestones on the way to the goal.
- v0.8d Milestones rules (proposed by Claude, built on alex's go-ahead):
  - Computed on the device from the user's own logs, never stored or sent: workouts finished (1 to 1,000), longest weekly streak (4 to 52 weeks), total volume lifted (kg or lb thresholds), personal records after a first session (1 to 100), days of food logged, check-ins and days weighed in.
  - No milestones for weight lost or gained, calories eaten or body measurements, so nothing rewards unsafe pacing or restriction.
  - Imported workouts count. Reached milestones show their date and a "New" tag for 7 days; Home shows the latest and the closest next one.
  - Sharing a milestone to the feed follows the weekly recap post format (PR #23) and comes once that is merged.
  - Not in v0.8d (later, needs approval): push notifications for new milestones, custom milestones, and badges on the public profile.
- v0.8e CSV export rules (proposed by Claude, built on alex's go-ahead):
  - Settings › Your data › Spreadsheet (CSV): one file at a time for workouts (one row per finished set), food diary (one row per food, with macros and any vitamins and minerals), body weight, measurements and check-ins.
  - Weights in both kg and lb, lengths in cm and in, times in local time. Files are built on the device and saved by the user; nothing is uploaded. Progress photos are never included.
  - The JSON export stays as the full backup.
  - Not in v0.8e (later, needs approval): a combined zip, scheduled exports, and import from BBR's own CSV.
- v0.8f Quick swap, ghost mode and muscle balance map rules (proposed by Claude, built on alex's go-ahead):
  - Builds on what existed: swap was already in the exercise ⋮ menu and the Previous column was already in the set grid.
  - Quick swap: a Swap button on every exercise card in the logger opens the swap list with same-muscle exercises that fit the user's equipment first. The swap keeps the set count and set types; values fill from the last time the new exercise was done; done ticks are not carried over.
  - Ghost mode: sets line up by position with the last finished session of that exercise. A done set beats last time with more weight at the same or more reps, more reps at the same or more weight, more reps (reps only), a longer time (timed), or farther, or the same distance faster (cardio). Warm-ups and sets whose type changed never count. Each beaten set shows ▲ and the card shows "Beat last time on X of Y sets". It is a comparison, not a goal; nothing tells the user to push harder.
  - Muscle balance map: Progress › Strength shows BBR's own front and back body outline, shaded by done working sets in the last 7 days. The main muscle gets 1 set and each helper muscle half; warm-ups are left out; older single "back" entries are shared across the three back groups. Four shades (none, under 5, 5 to 9, 10 or more) and a table give the same numbers in text. The shades describe what was done and are not a target.
  - Body art: the base image is alex's own, made with ChatGPT and supplied by alex on 29 Nov 2026. OpenAI's Terms of Use assign ownership of output to the user (checked 29 Nov 2026). BBR traces the muscle regions over it and tints them; the file is compressed to a 49 KB WebP. AI-made images may not be protected by copyright, so others could reuse it.
  - Not in v0.8f (later, needs approval): weekly set targets per muscle, a map on Home (approved later as v0.8g), choosing the period, and ghost mode against the best session instead of the last.
- v0.8g Muscles worked on Home rules (proposed by Claude, built on alex's go-ahead):
  - A "Muscles worked" card on Home, shown once any workout is finished. Seven day buttons cover the last 7 days, ending today; a dot marks days with a finished workout. Today is picked first.
  - The map and set counts follow the v0.8f rules for workouts started on the picked local day. A day with none says "no workout logged". A link goes to the 7-day balance on Progress › Strength.
  - Not in v0.8g (later, needs approval): days older than 7, a combined week view on Home, and planned-workout previews on the map.
- v0.8h Profile and settings menu rules (proposed by Claude, built on alex's go-ahead):
  - The Me button opens /me. With a BBR profile it goes to your own profile page, which has Edit profile and Settings buttons. Without one it offers "Set up profile". Offline, it says so and still links to Settings.
  - Settings is a menu in four groups, each row opening its own page: Account (BBR profile, Account and sync, Notifications), Preferences (Goals and targets, Units and display), Your data (Import from Hevy, Export and delete), About (data sources, terms, version). No setting was removed; each moved to a page.
  - The bell in the top bar is only the inbox of notifications you receive (it no longer links to alert settings); notification settings live under Settings › Notifications.
  - Layout follows a common grouped-list pattern in BBR's own styling; nothing is copied from another app.
- v0.8i Color scheme rules (proposed by Claude, built on alex's go-ahead):
  - Settings › Units and display › Color scheme: Electric Teal (default), Ice Blue, Volt Lime, Ember Orange, Violet, Crimson. Saved on this device only, like theme.
  - A scheme changes the accent (buttons, highlights, progress, muscle map tint), the button gradient and link color. It works with dark, light and high contrast. Each scheme has a darker light-mode version, all checked for WCAG AA.
  - The primary logo, app icon and brand palette in BRAND_GUIDELINES stay teal. Electric Cyan was previewed and declined.
  - Not in v0.8i (later, needs approval): custom colors, syncing the choice across devices, and per-scheme app icons.
- v0.8j Water goal and diary rules (proposed by Claude, built on alex's go-ahead):
  - Settings › Goals and targets › Daily water goal: type an amount in your units or tap "1 gallon". Allowed range is 1 to 6 litres (34 to 203 fl oz), with a note that needs vary and to check with a doctor if you have a heart or kidney condition. "Use setup estimate" clears it.
  - The goal used everywhere is your own goal, else the setup estimate, else 2.5 L. Saved on the profile, so it syncs.
  - Fuel › Diary has a Water card for the day shown: total against the goal, each drink with its time and a remove button, and quick adds in your units. It is the same water log Home uses, so both always match.
  - Empty scrolling fix ("some pages i can just keep scrolling and there is nothing there", iPhone home-screen app): pages are now exactly as tall as their content or the screen (no 100% height chain), each new page opens at the top, and if iOS leaves the page scrolled into empty space (for example after the keyboard closes) it is pulled back to the real bottom. Could not be reproduced in Chromium, and no iOS browser is available here, so it is only confirmed once alex checks on the iPhone.

- v0.8k Rest alarm sounds (proposed by Claude, built on alex's ask):
  - Settings › Notifications › Alarm sound: Beeps (the original, still the default), Chime, Bell, Whistle, Digital and Pulse. Tapping one plays it and saves it on this device.
  - Every sound is generated by the app from plain tones: no sound files, so nothing to license. Each is under 2.5 seconds at a moderate volume.
  - Only the in-app alarm changes. Alerts when the phone is locked or BBR is closed use the phone's own notification sound; web apps cannot set a custom one.

- v0.8l Glow look rules (proposed by Claude from alex's reference images, built on alex's reaction to the drafts):
  - Dark theme (and the default) only: glass panels with a lit lower edge, faint brushed-steel grain, angled tabs, glowing bars, a lit bottom nav with an underline on the active section, glowing done-set checks, and a lit rest timer and workout bar. Light and high-contrast themes keep their flat styling.
  - The glow follows the chosen color scheme, so all six schemes work.
  - The approved primary logo shows in the top bar (dark theme), made from the same artwork with its black background made transparent; it is not redrawn. Page titles stay for screen readers. The chrome barbell logo in alex's reference images was not adopted; changing the logo needs its own approval.
  - Calories show as a ring (kcal left in the middle) beside the macro bars on Fuel › Diary and the Home fuel card.
  - Personal-record badges are amber.
  - HRV and readiness percentages from the reference images were left out: BBR has no source for them.

- v0.8m Closer glow rules (proposed by Claude, built on alex's ask; merges only on alex's "merge"):
  - The approved logo sits large and centered above the top bar with lit lines on each side (dark theme). The Log button moves to the left of the button row.
  - Brighter cyan edges and outer glow on cards, bigger bold card headings, flat cyan bars, a thicker cyan calorie ring with a larger number, bigger angled tabs, bottom nav with dividers and larger icons, white exercise names and glass set inputs.
  - Shortcut tiles: Home (Workout, Log food, Scan, Check-in) and Fuel › Diary (Log food, Meals, Scan, Plan). Scan opens the barcode scanner straight away; Meals opens saved meals.
  - Not copied from the reference images: the chrome barbell logo (needs its own approval), HRV, readiness and stress figures (no data source), and exercise photos (no licensed images; see Unresolved).

- v0.8n Reference layout rules (proposed by Claude, built on alex's go-ahead; merges only on alex's "merge"):
  - Workout screen: a summary card (name, live time, volume, PR count); each exercise shows a picture of the body zoomed on the muscles it works (main muscle bright orange, helpers soft orange), drawn from alex's body-map image; done sets fold into one line ("65 lb × 12") with an amber PR badge, and tapping the line reopens it to edit; sets still to do keep their inputs with last time's numbers beside them.
  - A set is a PR when it is done, not a warm-up, and beats the best from finished workouts and every earlier set of that exercise today (weight: estimated 1RM up to 12 reps, or heavier weight; reps, time, distance: more). No PR badges the first time you do an exercise. (Superseded by v0.9e, 2 Dec 2026: no estimated 1RM anywhere; weighted lifts use heaviest weight and most reps.)
  - Bottom dock on the workout screen: add exercises, a big "Log set" button that ticks the next set (and starts rest), and Finish. While resting, the middle shows the timer with −15, +15 and Skip.
  - Macro bars show a percentage on wider screens. The Home readiness card shows last night's sleep as a ring against 8 hours, bars for sleep quality, readiness and energy, and tiles for stress, soreness, energy and sleep, all from your own check-in answers. It stays an estimate, not a medical assessment.
  - Kept out: the chrome logo, HRV and training-load figures (no data source), and exercise photos.

## Unresolved

- Trademark, domain and BBR name clearance.
- Simplified logo variants: header mark and light-background version. (App icon and favicon resolved 28 Nov 2026, see Approved.) The header still uses a plain "BBR" text mark.
- Exercise media licensing. (Food data licensing resolved: USDA public domain; Open Food Facts ODbL with attribution. Before any public release, review ODbL share-alike for stored Open Food Facts entries.)
- AI provider and cost model. AI Coach (roadmap v0.7) put on hold by alex on 28 Nov 2026; not to be started without alex's go-ahead.
- Privacy and legal review of storing health data in the cloud (Supabase, US) before any public or multi-user release. The in-app terms and privacy notice (`/terms`) are a plain-language draft, not legal advice.
- Email sender for confirmation emails: a transactional service connected as custom SMTP in Supabase (for example Resend: free plan 3,000 emails a month, 100 a day). Needs a domain BBR owns, which depends on the open domain decision.

## Release plan (Web v1)

| Release | Scope |
| --- | --- |
| v0.1 | Foundation: app shell, navigation, themes, onboarding and targets, Home, quick log (water, weight), settings, data export, PWA |
| v0.2 | Train: routines, exercise library, workout logger, rest timer, history, PRs |
| v0.3 | Fuel: food diary, food search, custom foods, barcode |
| v0.4 | Kitchen: meal plan, grocery list (recipes moved into v0.3). Merged 28 Nov 2026 |
| v0.5 | Progress and Recover: weight trend, measurements, photos, check-in, readiness. Merged 28 Nov 2026 |
| v0.6 | Cloud account and sync. Merged 28 Nov 2026; sign-in and sync confirmed working by alex |
| v0.6.1 | Home readiness card and "What fits?" meal finder |
| v0.6.2 | Calendar: month view of training, food, planned meals and check-ins |
| v0.7a | Accounts for BBR Connect: account required, 18+ and terms at sign-up, profile card, find people, delete account. Merged 28 Nov 2026 |
| v0.7b | Follow requests, share a workout, feed, likes, comments, profile showcase. Merged 28 Nov 2026 |
| v0.7c | Block, mute, report, admin list, rate limits; then open sign-up |
| v0.7d | Look refresh across the app (alex 28 Nov 2026: "the whole thing looks plain"): Teal to Cyan brand gradient on primary buttons, progress bars, avatars and today's date; lifted cards with section labels; profile cover and stat tiles; feed post stat tiles, PR chips and icon like and comment buttons. Light and high-contrast themes stay flat. |
| v0.7e | Notifications: in-app list for likes, comments and follows; rest alarm sound in the app; push alerts for rest, morning reminder and social activity |
| v0.7f | Plate calculator and weekly recap (recap sharing after v0.7c) |
| v0.7g | Vitamins and minerals in the diary; app icon from the primary logo. Merged 29 Nov 2026 |
| v0.8a | Import workout history from a Hevy CSV export |
| v0.8b | Saved meals and quick add |
| v0.8c | Goal weight and trend projection |
| v0.8d | Milestones (sharing to the feed after the recap post format lands) |
| v0.8e | CSV export |
| v0.8f | Quick exercise swap, ghost mode and the muscle balance map |
| v0.8g | Muscles worked on Home, by day |
| v0.8h | Me opens your profile; grouped Settings menu |
| v0.8i | Color scheme picker |
| v0.8j | Water goal and water in the diary; iPhone empty-scroll fix |
| v0.8k | Choice of rest alarm sounds |
| v0.8l | Glow look |
| v0.8m | Glow look closer to the reference |
| v0.8n | Workout screen and recovery card in the reference layout |
| v0.8o | Muscle filter shows main-muscle exercises only |
| v0.8p | Day muscle map: direct sets only, helpers shown apart |
| v0.8q | Rest alarm on every screen; more reliable iPhone sound |
| v0.8r | Redrawn icons in the reference style |
| v0.8s | Fuel diary in the mockup layout |
| v0.8t | Capsule icon on the vitamins and minerals card |
| v0.8u | Sign out in the Settings menu |
| v0.8v | Icon badges on Home cards |
| v0.8w | Body map badge for Muscles worked |
| v0.8x | Scan a barcode to add a recipe ingredient |
| v0.8y | Full nutrition and ingredients in the saved meal sheet |
| v0.8z | Water drink sizes and tappable goal |
| v0.9a | Settings gear in the top bar |
| v0.9b | Tappable water drink size |
| v0.9c | Forgot password and password reset |
| v0.9d | Water card fits on a computer |
| v0.9e | No estimated 1RM |
| v0.9f | Paste a plan into a routine |
| v0.9h | Paste a recipe into the recipe builder |
| v0.9i | Recipe page with step-by-step cooking |
| v0.9j | View past days on Home |
| v0.9k | Calendar day shown in full |
| v0.9l | Edit the ingredients of a logged recipe |
| v0.9m | Rest times you change are kept in the routine |
| v0.9n | Log set follows the exercise you're on |
