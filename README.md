# VYBE — movies, series & songs

Dark, cinematic streaming app for **Android phones, Android TV and laptops (web)**, built with Expo (React Native) + TypeScript and a Supabase backend. Everything used is free-tier.

You (the admin) paste video links; viewers browse, watch, build a watchlist and resume where they left off.

## Set it up (about 15 minutes, all from a browser)

### 1. Create the backend
1. Go to **supabase.com** → New project (free). If your free plan already has 2 active projects, pause one first.
2. Open **SQL Editor** → New query → paste all of `supabase/schema.sql` → **Run**.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon / publishable key**.
   (Never use the `service_role` key in this app.)
4. In **Authentication → Providers → Email**, leave email sign-in on. For fastest testing you can switch off "Confirm email".

### 2. Give the build your keys
GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Value |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | your Project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | your anon/publishable key |
| `EXPO_PUBLIC_TMDB_KEY` | *(optional)* free key from themoviedb.org/settings/api, enables auto-fill of posters, cast and trailers |

### 3. Build the app
GitHub repo → **Actions → Build VYBE → Run workflow**. When it finishes, download the **vybe-apk** artifact (a zip containing the `.apk`) and install it on your phone or TV. **vybe-web** is the laptop version.

### 4. Make yourself admin
1. Open the app → Profile → create your account.
2. In Supabase **SQL Editor** run (with your email):
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
3. Reopen the app → Profile → **Open admin dashboard**.

Nobody can make themselves admin: the role cannot be set at sign-up or edited by users, and the database enforces this regardless of what the app shows.

## Adding content
Admin dashboard → **Add title**. Choose Movie / Series / Song, optionally search TMDB to auto-fill, then paste video links, one per line:

```
1080p | https://your-cdn.com/movie-1080.mp4
720p  | https://your-cdn.com/movie-720.mp4
```
- Links must be **https** and point to a file or HLS (`.m3u8`) stream you host or are licensed to use.
- Several lines = the quality picker appears in the player.
- Subtitles: `en | English | https://…/movie.en.vtt` (WebVTT).
- Series: save the series, then add episodes (each with its own links).

Free places to host your own files: Cloudflare R2 (generous free tier), Supabase Storage (1 GB free), Internet Archive for public-domain films.

## Features
Netflix-style home with auto-rotating banner and rows, Explore with live search + type/genre filters, detail pages (cast, trailer, episodes, recommendations), accounts + profile, watchlist, favourites, continue watching, history, player with quality switching / subtitles / speed / resume / next episode, admin dashboard (content, episodes, users, publish/draft, featured), responsive layouts (side rail on wide screens), D-pad focus support and Android TV launcher entry.

## Develop locally
```bash
cp .env.example .env   # fill in values
npm install && npx expo install --fix
npm run web            # or: npm run android
npm run typecheck
```

## Security notes
- All tables use Row Level Security. Viewers can only read published titles and only touch their own watchlist/favourites/progress.
- Only `https` video and image links are accepted (database constraint + form validation).
- The anon key and TMDB key are bundled in the app by design (public-by-design keys). The TMDB key can only read public movie data.
