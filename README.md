# ReapBW

A Botswana 30-day daily savings app: members book a package, save daily, earn referral bonuses and withdraw.
React + TypeScript + Vite, Supabase (database, login, live updates), hosted free on GitHub Pages.
It installs on a phone like an app (home-screen icon, full screen).

## Put it online (GitHub Pages), about 15 minutes

### 1. Database (Supabase)
1. Create a project at supabase.com.
2. SQL Editor: paste `database/reapbw_full_database.sql`, click **Run**.
3. Project Settings > API: copy the **Project URL** and the **anon public** key.
   Never use the `service_role` key anywhere in this app.
4. Authentication > URL Configuration:
   - **Site URL**: `https://YOUR-NAME.github.io/YOUR-REPO/`
   - **Redirect URLs**: add the same address.
   (Needed for the password-reset and confirm-email links.)
5. Authentication > Providers > Email: switch "Confirm email" on or off, both work.

### 2. GitHub
1. Create a repository and upload everything in this folder (or `git push`). Do not upload `node_modules` or `.env`.
2. Settings > Secrets and variables > Actions > **New repository secret**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Settings > Pages > **Source: GitHub Actions**.
4. Push to `main` (or Actions > "Deploy to GitHub Pages" > Run workflow). After about 2 minutes the site is at
   `https://YOUR-NAME.github.io/YOUR-REPO/`.

### 3. Make yourself the admin
1. Open the site and register with your own email.
2. Put that email into `database/06_make_admin.sql`, run it in the Supabase SQL Editor, log in again.
   You now land on the Admin panel. Nobody can do this from the website.

## Installing the app
- **Android / Chrome / Edge**: an "Install the ReapBW app" bar appears (also "Install app" in the footer). Tap Install.
- **iPhone**: open in Safari, tap Share, then Add to Home Screen.

## How money actions work (all checked by the database)
| Action | Rule |
|---|---|
| Book a package | Creates a pending booking. Only the admin can approve (creates the savings plan and pays the referrer's bonus once, on the referred friend's first approved booking) |
| Daily save | "Mark Today's Save": one per Botswana calendar day, amount from the package, day number = calendar day since start, plan completes on day 30 |
| Deposit | Member records the Orange Money reference (each reference usable once); admin approves or rejects in the **Deposits** tab |
| Withdrawal | Minimum P450, at least 1 referred friend, one pending request at a time, never above the balance; admin approves in the **Withdrawals** tab |
To change the P450 minimum, edit `c_min` in `database/02_functions.sql` and `MIN_WITHDRAWAL` in the website code.

## Local development
```bash
cp .env.example .env     # fill in the two Supabase values
npm install
npm run dev              # http://localhost:5173
npm run build            # output in dist/
```

## Folders
```
src/            the website (pages, components, contexts, lib)
public/         icons, manifest.webmanifest, sw.js (makes it installable)
database/       SQL files 01-06, the one-paste file, and tests/
.github/        automatic deploy to GitHub Pages
```

## Database tests (optional)
On a plain local Postgres: run `database/tests/00_local_stub.sql`, then `database/01` to `04`, then
`database/tests/10_behaviour_tests.sql`. Expect `TOTAL pass=86 fail=0`. Never run the tests on your live project.
