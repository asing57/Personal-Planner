# Putting Planora online

Do these in order. Lines marked **You** need your own accounts or passwords. Everything else can be done for you
in chat once the login steps are finished.

**Never paste in chat:** database password, `sb_secret_...` keys, Google client secret, Razorpay key secret,
webhook secret.

## 1. Connect the test project

Done on 25 Dec 2026, and Google sign-in was switched on on 26 Dec 2026. The steps stay here for the real project later.

1. **You:** finish Part A and Part B in `docs/SUPABASE_SETUP.md`.
2. Put the project address and publishable key in `src/environments/environment.ts`.
3. Link the project, look at what would change, then apply it:

   ```powershell
   npx --prefix C:\Projects\planner supabase link --project-ref YOUR_PROJECT_ID --workdir C:\Projects\planner
   ```

   ```powershell
   npx --prefix C:\Projects\planner supabase db push --remote --dry-run --workdir C:\Projects\planner
   ```

   ```powershell
   npx --prefix C:\Projects\planner supabase db push --remote --workdir C:\Projects\planner
   ```

4. Upload the server functions. `--use-api` avoids Docker:

   ```powershell
   npx --prefix C:\Projects\planner supabase functions deploy delete-account create-order verify-payment razorpay-webhook --use-api --workdir C:\Projects\planner
   ```

5. Run the live attack test, where robot A tries to reach robot B's rows on the real project:

   ```powershell
   npm --prefix C:\Projects\planner run test:security:live
   ```

If "Delete my account" answers "Invalid JWT", the project still signs with the old shared secret. In Supabase open
**Project Settings**, then **JWT Keys**, and move to the new signing keys.

## 2. Put the app on Netlify (free)

The owner chose Netlify on 26 Dec 2026: https://planora-in.netlify.app

1. Build the folder that is uploaded, `dist\netlify`:

   ```powershell
   npm --prefix C:\Projects\planner run build:netlify
   ```

2. Upload it: ask Claude, or in Netlify open the project **planora-in**, then **Deploys**, and drop the folder
   `C:\Projects\planner\dist\netlify` there. Upload only this folder, never the whole project.
3. **You:** in Supabase, **Authentication**, **URL Configuration**, set the Site URL to
   `https://planora-in.netlify.app` and add `https://planora-in.netlify.app/sign-in` to the Redirect URLs. In
   Google, add the address to the JavaScript origins.

What to know about Netlify's free plan (read on 26 Dec 2026):

- 300 credits a month. A release costs 15, 1 GB of traffic 20 and 10,000 requests 2. When they run out the sites
  are paused until the next month. Nothing is charged.
- Netlify adds its badge to the page. `scripts/netlify.mjs` allows that one script and keeps the app working
  offline with it, and `hostBadge` leaves a free strip for it. If the browser console says a script was blocked,
  Netlify changed the badge: put the new value from that message into the script.

### Misuse and cost

- Supabase, Netlify and Google sign-in are on free plans here. Misuse can pause the app, but free plans do not send a
  bill. Keep it so: add no card, and do not upgrade, without reading what the plan charges for.
- `supabase/migrations/20261226120000_stop_misuse.sql` lets only Google make new accounts, stops at 100 accounts and
  lowers how much one account can store. To add another robot account, or more than 100 people, change it in a new
  migration first.
- Nothing can stop someone from loading the public page again and again. On Netlify that uses up the month's credits
  and pauses every site in the account until the next month.
- **You:** turn on two-step sign-in for Google, GitHub, Supabase and Netlify. Whoever gets into those accounts gets
  past every other protection.

## 3. Test payments (optional, no real money)

1. **You:** in Razorpay, switch the dashboard to **Test Mode** and create test keys. They start with `rzp_test_`.
   The code refuses live keys.
2. **You:** in Supabase, open **Edge Functions**, then **Secrets**, and add the names from
   `supabase\functions\.env.example` with your values. Set `PAID_PLAN_ENABLED` to `true`.
3. **You:** in Razorpay, **Account & Settings**, **Webhooks**, add
   `https://YOUR_PROJECT_ID.supabase.co/functions/v1/razorpay-webhook` with a long secret of your own, and tick
   `payment.captured` and `refund.processed`. Turn on automatic capture.
4. Set `paidPlanEnabled: true` in `src/environments/environment.ts`, build and upload again.

To switch payments off at once, set the secret `PAID_PLAN_ENABLED` to `false`. No new upload is needed.

## 4. Before real people use it

- [ ] A second Supabase project for real people: Google sign-in only, email sign-in **off**
- [ ] `testSignIn: false` in the settings of that build
- [ ] A lawyer has read the privacy page, terms and consent notice, and the word "Draft" is gone
- [ ] Name, address and email of the contact person are on the privacy page
- [ ] The refund rule is decided and written in the terms
- [ ] Decided: what does paying unlock? Today nothing is locked, because the brief does not say
- [ ] Decided: is "lifetime" for ₹299 safe, when hosting costs repeat every month?
- [ ] Name and trademark check for "Planora", which is still a working name
- [ ] Two-step sign-in on your Google, Supabase, Cloudflare, Razorpay and GitHub accounts
- [ ] Supabase paid plan, or accept that a quiet free project pauses and has no downloadable backups
- [ ] Google app published (it stays limited to listed test users until then)
- [ ] Tried on a real Android phone and a real iPhone

## Measuring week-4 retention

Open **SQL Editor** in Supabase, paste `supabase\reports\week-4-retention.sql`, and run it. It uses only a person's
number and the dates they opened the app.

## Monthly cost

| Item | Now, testing | Once people pay |
|---|---|---|
| Supabase | ₹0 | $25 for the Pro plan, which includes the first project |
| Cloudflare Pages | ₹0 | ₹0 |
| Domain name | none | roughly ₹1,000 a year, depending on the name |
| Razorpay | ₹0 in test mode | about 2% of each sale, plus 18% GST on that fee |

A ₹299 sale leaves about ₹292 after Razorpay's fee, before your own taxes. One Supabase month needs roughly 8 such
sales. A person who pays ₹299 once is a cost in every later month.

Prices were read on 25 Dec 2026 from [Supabase](https://supabase.com/pricing) and a
[Razorpay article](https://razorpay.com/blog/razorpay-payment-gateway-pricing-explained/). Check your own dashboard
before you decide.

## What protects people's data

- The database checks the owner on every row, for reading and for changing. 25 tables are attacked in the tests.
- Purchases can only be written by server functions. The server sets the price and checks Razorpay's signature.
- Secrets exist only in Supabase. A build stops if anything other than the publishable key is in the app.
- The browser is told to run only the app's own code and never to show the app inside another site.
- Limits per person stop one account from filling the database.
- Signing out removes the plan from the device.

No app can honestly be called unhackable. The largest remaining risks are a stolen Google, Supabase or Cloudflare
account, a virus or bad browser extension on someone's own device, and a fault not yet found. Before charging money,
pay an independent tester for a security review.

## Known problems

- Health, Meals, Home, People, Notes, Library and counted habits are not saved to an account yet.
- Google sign-in, Cloudflare and Razorpay have not been tried yet. They need your logins. On the test project,
  account deletion and real test payments have not been tried either, only on this laptop against stand-ins.
- Two devices open at once: the last change to the same item wins. The app reloads the plan when you return to it.
- Offline is for reading only, as the brief asks.
- A bill can repeat monthly only. Yearly insurance must be added as an expense or planned by hand.
- The landing page is drawn in the browser, so some search engines may show little of it.
- Google's sign-in page shows the Supabase address, not the app name, unless you buy a custom domain there.
- Deleting an account also deletes its purchase records. Ask the lawyer or accountant whether they must be kept.
