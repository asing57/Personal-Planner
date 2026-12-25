# Payday Planner

A planner that runs from payday to payday, for salaried Indians.

- Full brief (final decisions): `docs/SPEC.md`. Read it before starting any phase.
- Structure, versions, interpretations and risks: `docs/ARCHITECTURE.md`

## Current phase

**Phase 3 is in progress on branch `phase-3-supabase`. Tables, security rules, tests and sign-in are built and pass locally. Next: the owner follows `docs/SUPABASE_SETUP.md`, then apply the migrations and run the live test. Do not start Phase 4 until the owner says "next".**
Update this section at the end of every phase.

| Phase | Status |
|---|---|
| 0 Tools, spec, architecture | Done |
| 1 Design and 4 screens with sample data | Done |
| 2 Money rules and quick add | Done |
| 3 Supabase, security, sign-in | Built, waiting for the real project |
| 4 Today and Money on real data, setup | Not started |
| 5 Week, Goals, review, undo, search | Not started |
| 6 Install, offline, export, deletion, accessibility | Not started |
| 7 Public pages, deploy | Not started |
| 8 Razorpay test payments | Not started |
| 9 Full review and launch checklist | Not started |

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
| `npm run build` | Production build into `dist` |
| `npm run test:security` | Runs the real migrations in an in-memory PostgreSQL and tests user A against user B on every table. No account or Docker. |
| `npm run test:security:live` | The same attack on the real test project, with two robot accounts from `.env.test.local` |
| `npx supabase db push --remote --dry-run` | Shows which migrations would be applied. Without `--dry-run` it applies them. |
| `npm run format` | Tidies the code layout |

Use `npx ng`, not the global `ng`, which is an older version (21).

## Phase 1 notes

- Design plan and tokens: `docs/DESIGN.md`, `src/styles.css`.
- Data is sample data in memory. It resets on reload.
- Preview states by adding `?state=loading`, `error`, `empty` or `offline` to an address.
- Search comes in Phase 5.

## Phase 2 notes

- `core/money/payments.ts` turns bills into payments due. `alreadyLogged` belongs to one due date, and `firstDue` stops a new bill from being due before it starts. The database needs both.
- A bill added after its due day has passed starts next month, as the spec example requires. Setup in Phase 4 must therefore ask whether a bill was already due in the current cycle.
- `core/quick-add`: `readLine` reads one line, `entry.ts` keeps the person's corrections, `draft.ts` checks and describes. Add new wording to `quick-add.spec.ts` first.
- When a line is unclear it stays a task with its full text and a reason (`doubt`). Never guess silently, above all with money.
- Events and bills can be undone right after adding, but have no edit or remove button yet (Phases 4 and 5).

## Phase 3 notes

- `src/environments/environment.ts` holds the public URL and publishable key. While they are empty, sign-in is hidden and the app runs on sample data.
- Browser tests use `environment.e2e.ts` and answer Supabase requests themselves (`tests/e2e/account.spec.ts`).
- New table: add it to a new migration (RLS, policies, grants) and to `tests/security/rows.ts`. The local test fails if a table is missing there. Never edit a migration that was already applied.
- Test writes "blind" (without asking for rows back). Asking for rows also applies the reading rule and can hide a missing writing rule.
- `bill_payments` has one row per due date with `paid` and `already_logged`. Events keep minutes after midnight, like the app.
- `consented_at` is set by the database. Change `CONSENT_VERSION` in `account-store.ts` whenever the notice changes.
- The database does not limit habits to 6 or goals to 5. The app must do that in Phase 5.
- `activity_days` is not written yet. Do that with real data in Phase 4.
- Consent is checked online at every start. Phase 6 must let the app open offline for someone who already agreed.
- This is the TEST project: password sign-in is on. The real project (Google only, `testSignIn: false`) comes in Phase 7.
