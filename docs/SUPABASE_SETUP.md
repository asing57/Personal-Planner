# Setting up the free Supabase project

You do these steps, because they need your accounts and passwords. Checked against the Supabase guides on
25 Dec 2026. Buttons may have moved a little; if a screen looks different, stop and ask.

**Safe to share in chat:** the project ID and the *publishable* key (`sb_publishable_...`).
**Never share or paste in chat:** the database password, any *secret* key (`sb_secret_...`), the Google client
secret, or the passwords in `.env.test.local`.

This is the **test** project. A separate project for real people comes before launch. What follows this guide is in `docs/GO_LIVE.md`.

## Part A: the project (about 10 minutes)

1. Open https://supabase.com/dashboard and sign up or sign in. Choose the **Free** plan. No card is needed.
2. Choose **New project** and fill in:
   - Name: `payday-planner-test`
   - Database password: choose **Generate a password** and save it in your password manager.
   - Region: **South Asia (Mumbai)**, `ap-south-1`. It cannot be changed later.
   - If you see **Automatically expose new tables**, leave it **off**.
3. Choose **Create new project** and wait until it is ready.
4. Create the two robot accounts for the security test:
   - Open `C:\Projects\planner\.env.test.local` in Notepad. It holds two emails and two passwords.
   - In Supabase, open **Authentication**, then **Users**, then **Add user**, then **Create new user**.
   - Copy in the email and password of robot A. Keep **Auto Confirm User** ticked. Repeat for robot B.
5. Let this laptop talk to your project. Run this in PowerShell, and approve it in the browser page that opens:

   ```powershell
   npx --prefix C:\Projects\planner supabase login
   ```

6. Open **Project Settings**, then **API Keys**. Copy the **Publishable key**.
   The project ID is the 20 letters in the address bar after `/project/`.

Send those two values in chat. The tables are then created and tested for you.

## Part B: Google sign-in (about 15 minutes)

1. In Supabase, open **Authentication**, then **Sign In / Providers**, then **Google**. Copy the **Callback URL**.
   Keep this tab open.
2. Open https://console.cloud.google.com/auth/overview in a new tab. Create a project named `payday-planner`,
   then choose **Get started**:
   - App name `Personal Planner`, and your own email as the support and contact address
   - Audience: **External**
3. Under **Audience**, add your own Google address as a **test user**. Leave the app in testing.
4. Under **Data Access**, choose **Add or remove scopes** and tick `openid`, `userinfo.email` and `userinfo.profile`.
   Google does not add `openid` by itself. Add nothing else, then save.
5. Under **Clients**, choose **Create client**, then **Web application**:
   - Authorized JavaScript origins: `http://localhost:4200`
   - Authorized redirect URIs: the Callback URL from step 1
6. Google shows a **Client ID** and a **Client secret**. Paste both into the Supabase tab from step 1, turn
   Google on, and save.
7. In Supabase, open **Authentication**, then **URL Configuration**:
   - Site URL: `http://localhost:4200`
   - Redirect URLs: add `http://localhost:4200/sign-in`

## Good to know

- Supabase pauses a free project after about a week with little activity. Your data stays. Open the dashboard and
  choose **Restore**.
- Do not change tables in the Supabase dashboard. Changes go through the files in `supabase\migrations`.
- Google's page will show your Supabase address, not "Personal Planner", as the site you sign in to. Changing that
  needs a paid custom domain, so we leave it.

Sources: [migrations](https://supabase.com/docs/guides/deployment/database-migrations),
[API keys](https://supabase.com/docs/guides/getting-started/api-keys),
[Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google),
[redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls),
[Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
