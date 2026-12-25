# Payday Planner

A planner that runs from payday to payday, for salaried Indians.

- Full brief (final decisions): `docs/SPEC.md`. Read it before starting any phase.
- Structure, versions, interpretations and risks: `docs/ARCHITECTURE.md`

## Current phase

**Phase 1 is built on branch `phase-1-design` and waits for the owner to judge the design. Do not start Phase 2 until the owner says "next".**
Update this section at the end of every phase.

| Phase | Status |
|---|---|
| 0 Tools, spec, architecture | Done |
| 1 Design and 4 screens with sample data | Built, awaiting owner's design review |
| 2 Money rules and quick add | Not started |
| 3 Supabase, security, sign-in | Not started |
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
| `npm run format` | Tidies the code layout |

Use `npx ng`, not the global `ng`, which is an older version (21).

## Phase 1 notes

- Design plan and tokens: `docs/DESIGN.md`, `src/styles.css`.
- Data is sample data in memory. It resets on reload.
- Preview states by adding `?state=loading`, `error`, `empty` or `offline` to an address.
- Money, date and streak rules were needed for the screens, so `src/app/core` already exists with tests. Phase 2 completes it: test B as a unit test, plus the quick-add text rules.
- Quick add is a plain form (task or expense) until Phase 2. Search comes in Phase 5.
- `alreadyLogged` sits on the bill in sample data. In the database it must belong to one cycle's payment, not to the bill for ever.
