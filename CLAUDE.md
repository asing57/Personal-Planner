# Planora

A planner for the whole day, made for India. It began as "Payday Planner"; on 25 Dec 2026 the owner made it general.
Money is one section among twelve, not the main one. Where `docs/SPEC.md` puts payday first, this decision wins.

- Full brief (final decisions): `docs/SPEC.md`. Read it before starting any phase.
- Structure, versions, interpretations and risks: `docs/ARCHITECTURE.md`

## Current phase

**Redesign done on 25 Dec 2026 (branch `launch-ready`, pushed to `main`): whole-life sections, six themes, and a second pass that made it calm and minimal at the owner's request (`docs/DESIGN.md`, fourth version). The backend for the new sections is done too: ten new tables, applied to the test project and tested there. On 26 Dec 2026 the owner's earlier app (holdings, Four Buckets, SIP calculator) was rebuilt inside Money. On 27 Dec 2026 the useful parts of the owner's food project (TimingOS) were rebuilt inside Meals. Google sign-in is switched on in the test project. The online version for friends is https://planora-in.netlify.app (test project, `npm run build:netlify`, see `docs/GO_LIVE.md`). The owner wants Netlify only, never pages.dev. Next: Razorpay. The code is public at github.com/asing57/Personal-Planner, so nothing private may be committed.**
Update this section at the end of every phase.

| Phase | Status |
|---|---|
| 0 Tools, spec, architecture | Done |
| 1 Design and 4 screens with sample data | Done |
| 2 Money rules and quick add | Done |
| 3 Supabase, security, sign-in | Test project connected and tested. Google sign-in switched on |
| 4 Today and Money on real data, setup | Done locally |
| 5 Week, Goals, review, undo, search | Done locally |
| 6 Install, offline, export, deletion, accessibility | Done locally |
| 7 Public pages, deploy | Test version live at planora-in.netlify.app |
| 8 Razorpay test payments | Built and switched off. Needs test keys |
| 9 Full review and launch checklist | Done: `docs/GO_LIVE.md` |

## Working with the owner

- The owner is a Business Analyst, new to coding, on Windows. Use simple words, exact PowerShell commands and full paths.
- Do the work yourself. Ask only for what you cannot do, such as creating accounts or entering keys.
- One phase at a time. At the end: build, run tests, commit, say how to check it, list what is untested, then STOP until "next".
- Never say something works unless you ran it. Push back on risky requests.
- Check current official docs before using Angular, Supabase, Cloudflare or Razorpay commands.
- Load the `frontend-design:frontend-design` skill before any UI work.

## Code rules

- Angular 22, TypeScript 6.0 strict (not 7: Angular 22 rejects it), standalone components, signals, Tailwind 4.
- `src/app/core` is pure TypeScript: no Angular, browser or Supabase imports.
- Screens use stores, stores use repositories. Screens never call Supabase.
- Money is integer paise. Calendar dates are `YYYY-MM-DD`. "Today" is Asia/Kolkata.
- Safe-to-spend and quick-add tests in the spec must always pass.
- Every screen has loading, empty, error and offline states. WCAG AA. No sideways scrolling at 360, 768 and 1280 px.

## Security rules

- Every table: Row Level Security, owner policies and explicit `grant` lines in the same migration.
- Angular holds only the Supabase publishable key. Secrets live only in Edge Function secrets.
- Never ask for secrets in chat. Never commit `.env` files.
- Never log journal, mood or money details.
- Razorpay stays in test mode. `PAID_PLAN_ENABLED` is off by default.
- No paid services. Do not require Docker.

## Commands

Run in `C:\Projects\planner`:

| Command | What it does |
|---|---|
| `npm install` | Installs the packages. Needed once. |
| `npm start` | Runs the app at http://localhost:4200. Stop with Ctrl+C. |
| `npm test` | Unit tests |
| `npm run test:e2e` | Builds the app, then runs browser tests in the installed Chrome. Screenshots go to `test-results/screens`. |
| `npm run build` | Production build into `dist`, then the security headers (`scripts/headers.mjs`) |
| `npm run build:live` | The online version for friends, into `dist/live`: test project, no test-account form |
| `npm run build:netlify` | The same, made ready for Netlify in `dist/netlify`. Upload only that folder |
| `npm run test:security` | Runs the real migrations in an in-memory PostgreSQL and tests user A against user B on every table. No account or Docker. |
| `npm run test:security:live` | The same attack on the real test project, with two robot accounts from `.env.test.local` |
| `npx supabase db push --remote --dry-run` | Shows which migrations would be applied. Without `--dry-run` it applies them. |
| `npm run test:functions` | Type-checks the Edge Functions and runs them in Deno against stand-ins for Supabase and Razorpay |
| `npm run test:all` | Every test that needs no account |
| `npm run images` | Redraws the icons and landing pictures. Needs `npm start` running. Run after a visible change to Week or Money. |
| `npm run format` | Tidies the code layout |

Use `npx ng`, not the global `ng`, which is an older version (21).

## Phase 1 notes

- Design plan and tokens: `docs/DESIGN.md`, `src/styles.css`.
- Data is sample data in memory. It resets on reload.
- Preview states by adding `?state=loading`, `error`, `empty` or `offline` to an address.

## Phase 2 notes

- `core/money/payments.ts` turns bills into payments due. `alreadyLogged` belongs to one due date, and `firstDue` stops a new bill from being due before it starts. The database needs both.
- A bill added after its due day has passed starts next month, as the spec example requires. Setup in Phase 4 must therefore ask whether a bill was already due in the current cycle.
- `core/quick-add`: `readLine` reads one line, `entry.ts` keeps the person's corrections, `draft.ts` checks and describes. Add new wording to `quick-add.spec.ts` first.
- When a line is unclear it stays a task with its full text and a reason (`doubt`). Never guess silently, above all with money.

## Phase 3 notes

- `src/environments/environment.ts` holds the public URL and publishable key. While they are empty, sign-in is hidden and the app runs on sample data.
- Browser tests use `environment.e2e.ts` and answer Supabase requests themselves (`tests/e2e/account.spec.ts`).
- New table: add it to a new migration (RLS, policies, grants) and to `tests/security/rows.ts`. The local test fails if a table is missing there. Never edit a migration that was already applied.
- Test writes "blind" (without asking for rows back). Asking for rows also applies the reading rule and can hide a missing writing rule.
- `bill_payments` has one row per due date with `paid` and `already_logged`. Events keep minutes after midnight, like the app.
- `consented_at` is set by the database. Change `CONSENT_VERSION` in `account-store.ts` whenever the notice changes.
- The database also limits rows per person (`limits.sql`, lowered in `stop_misuse.sql`). Only Google can make new accounts, at most 100.
- This is the TEST project: password sign-in is on. The real project (Google only, `testSignIn: false`) comes in Phase 7.

## Phases 4 to 9 notes

- `PlannerStore` holds `data` (on screen) and `saved` (what the database is known to hold). `edit()` changes `data`; `sync()` saves the difference and repeats after a failure. Never write to a repository from a screen.
- New editable thing: add it to `Editor` targets and `features/shell/editors.ts`. Removing always offers Undo.
- The plan copy and the remembered account live in localStorage and are cleared on sign-out. An account that cannot be reached shows the copy, read-only (`stale`).
- The sky follows India's clock (`skyPhase`). Text on it must pass contrast in all four phases; a test checks.
- Any new outside address must be added to `scripts/headers.mjs`, or the browser blocks it.
- Payment rules live in `supabase/functions/_shared/payments.ts`. Live Razorpay keys are refused there on purpose.
- What a paid plan unlocks is the owner's decision. Nothing is locked now.
- Browser tests use `tests/e2e/fake-supabase.ts`. It does not check rules; `tests/security` does.

## What I own notes (26 Dec 2026)

- Money has four parts: `/money`, `/money/own`, `/money/buckets`, `/money/sip`, joined by `ui/money-head.ts`. Rules are in `core/money/holdings.ts`, `buckets.ts` and `growth.ts`, with the earlier app's test figures.
- `WealthStore` reads and changes `life.holdings`, `life.moves` and `life.buckets` through `PlannerStore.changeLife`. The dialogs are in `shell/wealth-editor.ts`, not in `editors.ts` or `life-editor.ts`.
- A holding serves one goal or one bucket, never both. The value of holdings for a goal is added to its savings on screen and is not stored in the goal.
- A missing cost is never guessed. Such holdings stay out of the gain, and the screen says how many.
- Never say what to buy. The buckets are "one way to think", with the person's own assumptions.
- Every amount on a screen goes through the `money` pipe, so "Hide amounts" can cover it.
- Left out on purpose: broker connections, AI reports, Stripe, tags, activity log. For later: CSV import, daily fund prices (AMFI's file is free, but needs a server job because browsers may not read it).

## Food and day notes (27 Dec 2026)

- Meals has three parts: `/meals`, `/meals/ideas`, `/meals/day`, joined by `ui/meals-head.ts`. Rules are in `core/food/food.ts` and `core/life/day-plan.ts`; the ideas are in `core/food/ideas.ts`.
- Every idea has hand-written labels (`inside`), checked against its ingredients by `food.spec.ts`. When in doubt, add the label. Never say that an idea is safe for an allergy.
- No scores and no health claims. The last tea or coffee is the person's own rule.
- Times count from waking, so night shifts work. Only times the person chose are stored; the others are worked out.
- `life.routine` and `life.food` hold one row or none (`day_plans`, `food_choices`). Choosing nothing stores nothing.
- Left out on purpose: medical reports, coach, scores, push reminders.
- `ideas.ts` must stay out of the shell and Today, so it loads only with Meals.

## Whole-life redesign notes

- Health, meals, shopping, chores, renewals, people, notes and library are `PlannerData.life`. `LifeStore` (`state/life-store.ts`) reads and changes them through `PlannerStore.changeLife`, so saving, retry, undo and the offline copy are shared. Their tables are in `data/supabase/life-tables.ts`.
- Form limits and database checks must match. A value the database refuses blocks all later saving.
- A new part of `PlannerData` also needs a default in `emptyData()`, because older offline copies miss it.
- Health's water (`health_logs`) and a counted habit such as "Drink water" (`habit_amounts`) are separate for an account. Only the sample shares them.
- `tests/security/live.spec.ts` also runs the app's own `SupabaseRepository` with a full plan on the test project.
- Sections are listed once in `ui/sections.ts`. Forms for life items are described in `shell/life-editor.ts`.
- Calm rules: colour only in the sky, the habit tiles and one main button per screen. No coloured icon beside a heading. Prefer one sheet with columns over many cards. Headings and figures use `font-display` (Newsreader) at normal weight.
- The laptop menu can be folded to icons (`Appearance.folded`, kept on the device).
- Themes: `[data-palette]` in `styles.css` and `PALETTES` in `state/appearance.ts`. Use tokens, never fixed colours. `.hued` with `--hue` gives a section or item its own colour.
- An account may keep 12 habits (`MAX_HABITS`, also a database limit; it was 6). Never save the sample to an account.
- Since 26 Dec 2026 the owner calls the app Planora. Other planner apps use that name too, so it still needs a trademark check.
- Internal ids still say `payday-planner` (package, `dist` folder, Supabase config) on purpose.
- `node scripts/shots.mjs <folder>` pictures every screen from the running app.
