# LifeQuest: level up your life, one quest at a time

A single-player RPG habit, fitness and nutrition tracker. React + TypeScript + Vite + Tailwind, Supabase (Postgres, Auth, Storage, RLS), hosted on Cloudflare Pages.

## 1. Supabase setup
1. Create a project at supabase.com.
2. SQL editor: run `supabase/migrations/0001_core_schema.sql`, then `0002_game_logic.sql`, then `0003_gap_fixes.sql`, then `0004_speed.sql` (or `supabase db push`).
3. Authentication → URL Configuration: set **Site URL** to your Pages URL and add it (and `http://localhost:5173`) to **Redirect URLs**. Password reset and Google sign-in return there.
4. Google sign-in (optional): Authentication → Providers → Google, with your Google OAuth client ID and secret.
5. Copy the project URL and the **anon** key (Settings → API). Never put the service-role key in this app.

Registration is **private by default**: once the first account exists, sign-ups are rejected by a database trigger. To reopen it temporarily, use Settings → Privacy and security, or run `update app_config set private_registration = false;`.

## 2. Run locally
```
cp .env.example .env     # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```
`npm run build` type-checks and builds to `dist/`.

## 3. Deploy to Cloudflare Pages
- Connect the repo in Cloudflare Pages (or `npx wrangler pages deploy dist`).
- Framework preset: Vite. **Build command** `npm run build`. **Output directory** `dist`. Node 20 (`.nvmrc`).
- Environment variables (Production and Preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- SPA routing is handled by `public/_redirects` (`/* /index.html 200`).
- Before relying on it: `npm run build && npm run preview` and sign in against your Supabase project.

## Speed
- Taps update the screen instantly (optimistic), then sync to the server in order in the background. Measured at 46-86 ms tap-to-screen even with 250 ms of simulated network delay.
- One server round trip per action (`set_habit_entries` batches gym + cardio + strength), about 6 ms server-side with a year of data.
- Boot paints after one parallel batch of small tables; long history and XP log stream in behind it.

## How XP stays correct
- The app never writes XP. It calls `set_habit_entry()`, which saves the entry and reconciles the XP ledger in one transaction.
- Each entry has an XP snapshot. The function books only the difference between what the entry should be worth and what is already in `xp_transactions`. Replays add nothing, and un-completing or deleting books a negative reversal.
- One-time rewards (streak milestones, achievements, quest claims) have a unique key, so they cannot be paid twice.
- `xp_transactions`, `player_stats` and `levels` are read-only to clients (RLS). `SUM(xp_transactions) = player_stats.total_xp` always.
- Habits are archived, never deleted, and entries keep the habit name from when they were logged.

## Known limits
- Reminders use browser notifications and fire while the app is open; background push would need a push server.
- Closed-app step counting isn't possible in a web app: steps are entered manually.
- Custom achievements/quests support the rule types shown in the forms.
