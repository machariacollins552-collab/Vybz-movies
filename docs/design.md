# VYBE design (short)

**Intent.** One app for movies, series and songs that runs on Android phone, Android TV and laptops. The admin pastes video links; viewers watch.

**Source of truth.** Handwritten note ("admin pastes the movie, series & songs"; phone + TV + laptop; Android) and the user's goals list. Look and feel follows the Cinevia mockup (deep green-black, peach accent, serif titles).

**Decisions made with the user.**
- Start fresh (no existing code was found on GitHub).
- Expo + TypeScript (one codebase for phone, TV and web).
- **Accounts: option A.** Anyone can browse. Viewers may sign up for watchlist/history/profile. Only `role = 'admin'` can manage content.

**Approaches considered.**
1. Expo + Supabase (chosen): one codebase, free, RLS enforces admin-only writes.
2. Native Kotlin + Compose: best TV performance but no laptop version and slower to build.
3. Flutter: also cross-platform, but a new stack for the owner.

**My calls (not yet confirmed by the user).**
- Quality selection = several links per title (HLS adaptive streams work via an "Auto" link). Subtitles are `.vtt` files rendered by the app, so they work everywhere.
- Built-in React Native `Animated` instead of Reanimated, to keep native dependencies and build risk low.
- Android TV via a config plugin (Leanback launcher entry, touchscreen optional) plus D-pad focus rings, rather than the separate TV fork of React Native.
- https-only media links; a rights confirmation is required when adding content.
- TMDB import is optional; the key ships in the client (read-only public data).

**Non-goals.** Hosting video files, DRM, payments, in-app downloads, deleting auth users (needs a server-side key).
