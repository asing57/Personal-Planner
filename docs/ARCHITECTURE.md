# Architecture proposal (Phase 0)

Status: proposed, waiting for the product owner. Facts and versions checked on 25 Dec 2026.

> Since 25 Dec 2026 the app is a whole-life planner called Planora. The new sections are
> `PlannerData.life`, saved in ten tables of their own (`data/supabase/life-tables.ts`), and since 26 Dec 2026 three more for what a person owns. See `CLAUDE.md`.

## 1. The app in one picture

```
Phone or laptop browser
  Angular app (screens)
    -> stores (hold what the screen shows)
        -> core rules (pure sums: money, dates, quick add, streaks)
        -> repositories (load and save)
             Phases 1-2: sample data kept in memory
             Phase 3 on: Supabase database in Mumbai
                           Row Level Security: each user sees only their own rows
                         Supabase Edge Functions (private work)
                           payments, webhook, account deletion
Cloudflare Pages delivers the app's files.
```

Main idea: **screens never talk to the database directly.** They ask a store, which asks a repository. Phase 1 uses a sample repository; later we swap in the Supabase one without rewriting the screens.

## 2. Folder structure

```
C:\Projects\planner
  CLAUDE.md                  rules, commands, current phase
  docs\                      SPEC.md, ARCHITECTURE.md, later DESIGN.md
  src\
    styles.css               design tokens (colours, spacing, dark mode)
    environments\            public settings only (Supabase URL and publishable key)
    app\
      core\                  pure TypeScript: no Angular, no Supabase
        money\               paise, Rs formatting, salary cycle, safe to spend
        dates\               Asia/Kolkata "today", date-only helpers
        quick-add\           text -> task, event, expense or bill
        habits\              streaks and rest days
      data\
        models.ts            shared types
        repositories.ts      the load/save contract
        sample\              sample data version
        supabase\            real version (Phase 3 on)
        offline\             last loaded data, read-only (Phase 6)
      state\                 signal stores, undo
      ui\                    shared pieces: kite, buttons, sheets, status messages
      features\
        today\ week\ money\ goals\
        quick-add\ setup\ settings\ auth\ public-pages\
  supabase\
    migrations\              numbered SQL files
    functions\               create-order, verify-payment, razorpay-webhook, delete-account
  tests\
    security\                user A versus user B, every table
    e2e\                     Playwright journeys and screenshots
```

Unit tests sit beside the file they test (`safe-to-spend.spec.ts`).

## 3. Versions

| Tool | Version | Note |
|---|---|---|
| Node.js | 24.15.0 installed | Exactly the minimum Angular 22 accepts on the 24 line. Do not downgrade. |
| Angular | 22.3 | The laptop has the older command-line tool 21.2.8 installed globally. We use the project's own copy through `npx`, so nothing global changes. |
| TypeScript | 6.0 | 7.1 is the newest, but Angular 22 only accepts 6.0. |
| Tailwind CSS | 4.3 | |
| Vitest | 4 or 5 | The unit test tool supported by Angular's build. |
| Playwright | 1.66 | |
| Supabase CLI | 3.8 | Installed inside the project in Phase 3. |

Supabase functions are deployed with `--use-api`, the documented option that avoids Docker. Migrations go straight to the hosted project with `supabase db push`; we confirm that it runs without Docker in Phase 3.

## 4. Choices and why

| Choice | Alternative | Reason |
|---|---|---|
| Browser-only app | Server-rendered pages | Simpler, free, and suits a signed-in planner. Cost: the landing page is weaker for search engines. We can pre-render public pages in Phase 7. |
| Angular signals in small stores | NgRx | Enough for 4 screens, with less to learn. |
| Repository layer | Supabase calls inside screens | Allows Phase 1 without accounts, and makes testing easy. |
| Read-only offline copy | Full offline editing | As specified. It avoids conflicting edits. The copy is wiped on sign-out because it holds money and journal data. |
| Cloudflare Pages | Cloudflare Workers | As specified, and still supported. Cloudflare now puts new features into Workers first; moving later is a small job. |

## 5. Data and security rules

- Money: `bigint` paise. Calendar dates: `date`. Event times: a date plus minutes after midnight, India time.
- Every table has `user_id`, Row Level Security and explicit grants. Supabase no longer opens new tables to the app automatically, so each migration must contain the `grant` lines as well as the policies.
- Links between tables also check the owner, so a bill payment cannot point to another user's bill.
- `purchases`: users can only read. Only Edge Functions write.
- Use the new key types: publishable (`sb_publishable_...`) in Angular and secret (`sb_secret_...`) only in Edge Functions. The old `anon` and `service_role` keys are being retired in early 2027.
- Payment functions: price comes from the server, signature is checked on the server using our stored order id, and the webhook is checked against its raw text. Repeats are ignored because an order can become paid only once, whatever the number of messages. This also covers a repeat sent by hand, which carries a new event id.
- Undo: the removed item is added again with the same id. Nothing deleted is kept in the database.

## 6. How we read unclear parts of the brief

These are defaults. None blocks Phase 1.

1. **Planned savings** is one amount for the cycle. Monthly amounts on goals are shown as a split of it, not subtracted again. A SIP entered as a fixed payment counts only as a fixed payment.
2. **Month-end bills.** A bill due on a day that a month lacks moves to that month's last day, the same as salary. With salary date 31 and a bill due on the 30th, the 31 Jan to 27 Feb cycle has no payment and the 28 Feb to 30 Mar cycle has two (28 Feb and 30 Mar). The sum follows real due dates, and the screen will explain "2 payments fall in this cycle".
3. **Payday on a weekend or holiday.** We use the salary date as entered. We do not guess that the bank paid early.
4. **Kite.** Each morning starts at the same resting height, already flying. Finishing things lifts it. A missed day changes nothing and is never mentioned.
5. **Test C** has 9,000 of card spending already logged but only 6,500 of expenses this cycle, so some was logged in an earlier cycle. The formula still gives 20,500.

### Added in Phase 2: how quick add reads a line

1. **Direction.** Plans look forward and expenses look back: "Tue" is the coming Tuesday for a task, the latest Tuesday for an expense.
2. **Same weekday.** "Friday" typed on a Friday means next Friday. "This Friday" means today.
3. **Expenses need a past word** (spent, paid, bought) and one clear amount. "Lunch 450" stays a task with a hint.
4. **"Paid rent 20000"** stays a task with a warning, because rent may already be a bill and would be counted twice.
5. **Times need am or pm** or a 24-hour time. "At 4" stays a task with a hint.
6. **Events last 60 minutes** unless a length is given, and must end by midnight.
7. **Only monthly payments repeat.** "Gym every Monday" is saved once, with a note.
8. Dates such as 5/1 are read as day/month.

## 7. Free plan limits that affect us

| Limit | Effect |
|---|---|
| Supabase pauses a free project after about a week of low activity | The app stops until you restore it from the dashboard. Fine for testing, not for paying users. |
| No downloadable daily backups listed for the free plan | We need our own export routine before real users arrive. |
| 500 MB database, 50,000 monthly users, 500,000 function calls | Ample for testing. |
| Two free projects | Enough for one test and one real project. |
| Built-in email: 2 messages an hour, only to your own team | Confirms the Google sign-in decision. Test accounts must be created without email confirmation. |
| Cloudflare Pages: 500 builds a month, 20,000 files | Ample. |

## 8. Risks and pushback

1. **Test accounts and real users should not share a project.** Email and password sign-in must be on for tests. Recommendation: a test project with password sign-in, and a separate real project with Google only. Both fit the free plan.
2. **"Delete all data" may conflict with record-keeping.** Commentary on the DPDP Rules describes a one-year minimum for keeping certain logs, and payment records may have tax rules. The lawyer must decide what is kept, and the deletion screen must say it honestly.
3. **Lifetime at Rs 299** is a promise to run a service indefinitely for a single payment, while hosting costs repeat. Decide before going live.

## 9. DPDP preparation (due 13 May 2027)

From secondary commentary, not the official Gazette text. Check the official text in Phase 7 and with a lawyer.

- A standalone, plain-language notice listing each kind of data and why it is used
- Consent that is as easy to withdraw as to give
- Ways to access, correct and erase data, and a complaints contact (reported limit: 90 days)
- Breach notice to affected users and the Data Protection Board (reported: detailed report within 72 hours)
- Reasonable security safeguards and a retention schedule
- Parental consent for under-18s; the simplest approach is an 18+ service

## 10. Sources

- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase table access change](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically)
- [Supabase email limits](https://supabase.com/docs/guides/auth/auth-smtp)
- [Supabase project pausing](https://supabase.com/kb/faqs/platform/free-project-pausing)
- [Supabase billing](https://supabase.com/docs/guides/platform/billing-on-supabase)
- [Supabase backups](https://supabase.com/docs/guides/platform/backups)
- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- [Cloudflare Workers best practices](https://developers.cloudflare.com/workers/best-practices/workers-best-practices/)
- [Razorpay Standard Checkout](https://razorpay.com/docs/developer-tools/integrations/standard-checkout)
- [Razorpay webhook FAQs](https://razorpay.com/docs/us/webhooks/faqs)
- [DPDP Rules overview, SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)
- Angular, TypeScript and tool versions: npm registry
