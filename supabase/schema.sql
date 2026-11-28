-- VYBE Movies: full Supabase schema. Run once in: Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: objects use IF NOT EXISTS / OR REPLACE / DROP POLICY IF EXISTS.

create extension if not exists pgcrypto;

-- ───────────── profiles ─────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  role text not null default 'viewer' check (role in ('viewer', 'admin')),
  created_at timestamptz not null default now()
);

-- Every new auth user gets a viewer profile. Role can NEVER be chosen at sign-up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ───────────── catalogue ─────────────
create table if not exists public.genres (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique
);

create table if not exists public.titles (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('movie', 'series', 'song')),
  title text not null,
  overview text,
  poster_url text,
  backdrop_url text,
  release_date date,
  rating numeric(3,1) check (rating is null or (rating >= 0 and rating <= 10)),
  runtime_minutes int check (runtime_minutes is null or runtime_minutes >= 0),
  cast_members jsonb not null default '[]'::jsonb,
  trailer_youtube_id text,
  tmdb_id int,
  is_published boolean not null default true,
  is_featured boolean not null default false,
  allow_download boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists titles_kind_created_idx on public.titles (kind, created_at desc);
create index if not exists titles_featured_idx on public.titles (is_featured) where is_featured;
create index if not exists titles_title_idx on public.titles (lower(title));

create table if not exists public.title_genres (
  title_id uuid not null references public.titles(id) on delete cascade,
  genre_id uuid not null references public.genres(id) on delete cascade,
  primary key (title_id, genre_id)
);
create index if not exists title_genres_genre_idx on public.title_genres (genre_id);

create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.titles(id) on delete cascade,
  season_number int not null default 1 check (season_number >= 0),
  episode_number int not null check (episode_number >= 0),
  name text not null,
  overview text,
  runtime_minutes int,
  still_url text,
  created_at timestamptz not null default now(),
  unique (title_id, season_number, episode_number)
);

-- A playable file belongs to a title (movie/song) OR an episode, never both.
create table if not exists public.video_sources (
  id uuid primary key default gen_random_uuid(),
  title_id uuid references public.titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  quality text not null default 'Auto',
  url text not null check (url ~* '^https://'),
  created_at timestamptz not null default now(),
  check ((title_id is not null) <> (episode_id is not null))
);
create index if not exists video_sources_title_idx on public.video_sources (title_id);
create index if not exists video_sources_episode_idx on public.video_sources (episode_id);

create table if not exists public.subtitles (
  id uuid primary key default gen_random_uuid(),
  title_id uuid references public.titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  language text not null,
  label text not null,
  url text not null check (url ~* '^https://'),
  check ((title_id is not null) <> (episode_id is not null))
);
create index if not exists subtitles_title_idx on public.subtitles (title_id);
create index if not exists subtitles_episode_idx on public.subtitles (episode_id);

-- ───────────── per-user data ─────────────
create table if not exists public.watchlist (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, title_id)
);

create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, title_id)
);

create table if not exists public.watch_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title_id uuid not null references public.titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  episode_key uuid generated always as (coalesce(episode_id, '00000000-0000-0000-0000-000000000000'::uuid)) stored,
  position_seconds int not null default 0,
  duration_seconds int not null default 0,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, title_id, episode_key)
);
create index if not exists watch_progress_user_idx on public.watch_progress (user_id, updated_at desc);

create or replace function public.save_progress(p_title uuid, p_episode uuid, p_position int, p_duration int)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  insert into public.watch_progress (user_id, title_id, episode_id, position_seconds, duration_seconds, completed, updated_at)
  values ((select auth.uid()), p_title, p_episode, greatest(p_position, 0), greatest(p_duration, 0),
          (p_duration > 0 and p_position >= p_duration * 0.95), now())
  on conflict (user_id, title_id, episode_key) do update
    set position_seconds = excluded.position_seconds,
        duration_seconds = excluded.duration_seconds,
        completed = excluded.completed,
        updated_at = now();
end $$;
revoke all on function public.save_progress(uuid, uuid, int, int) from public, anon;
grant execute on function public.save_progress(uuid, uuid, int, int) to authenticated;

-- Admin-only role change. Admins cannot demote themselves (prevents locking everyone out).
create or replace function public.set_user_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_role not in ('viewer', 'admin') then raise exception 'invalid role'; end if;
  if p_user = (select auth.uid()) and p_role <> 'admin' then raise exception 'you cannot demote yourself'; end if;
  update public.profiles set role = p_role where id = p_user;
end $$;
revoke all on function public.set_user_role(uuid, text) from public, anon;
grant execute on function public.set_user_role(uuid, text) to authenticated;

-- ───────────── Row Level Security ─────────────
alter table public.profiles enable row level security;
alter table public.genres enable row level security;
alter table public.titles enable row level security;
alter table public.title_genres enable row level security;
alter table public.episodes enable row level security;
alter table public.video_sources enable row level security;
alter table public.subtitles enable row level security;
alter table public.watchlist enable row level security;
alter table public.favorites enable row level security;
alter table public.watch_progress enable row level security;

-- profiles: read/update own row (only name + avatar are updatable); admins read all.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- catalogue: anyone can read published content; only admins write.
drop policy if exists genres_read on public.genres;
create policy genres_read on public.genres for select to anon, authenticated using (true);
drop policy if exists genres_admin on public.genres;
create policy genres_admin on public.genres for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists titles_read_anon on public.titles;
create policy titles_read_anon on public.titles for select to anon using (is_published);
drop policy if exists titles_read_auth on public.titles;
create policy titles_read_auth on public.titles for select to authenticated using (is_published or public.is_admin());
drop policy if exists titles_admin on public.titles;
create policy titles_admin on public.titles for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists title_genres_read on public.title_genres;
create policy title_genres_read on public.title_genres for select to anon, authenticated using (true);
drop policy if exists title_genres_admin on public.title_genres;
create policy title_genres_admin on public.title_genres for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists episodes_read on public.episodes;
-- Episodes, links and subtitles of an unpublished (draft) title are hidden too, not just the title row.
-- Admins still see everything through the *_admin policies below.
create policy episodes_read on public.episodes for select to anon, authenticated
  using (exists (select 1 from public.titles t where t.id = episodes.title_id and t.is_published));
drop policy if exists episodes_admin on public.episodes;
create policy episodes_admin on public.episodes for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists sources_read on public.video_sources;
create policy sources_read on public.video_sources for select to anon, authenticated
  using (
    exists (select 1 from public.titles t where t.id = video_sources.title_id and t.is_published)
    or exists (
      select 1 from public.episodes e join public.titles t on t.id = e.title_id
      where e.id = video_sources.episode_id and t.is_published
    )
  );
drop policy if exists sources_admin on public.video_sources;
create policy sources_admin on public.video_sources for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists subtitles_read on public.subtitles;
create policy subtitles_read on public.subtitles for select to anon, authenticated
  using (
    exists (select 1 from public.titles t where t.id = subtitles.title_id and t.is_published)
    or exists (
      select 1 from public.episodes e join public.titles t on t.id = e.title_id
      where e.id = subtitles.episode_id and t.is_published
    )
  );
drop policy if exists subtitles_admin on public.subtitles;
create policy subtitles_admin on public.subtitles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- per-user tables: a user only ever sees and changes their own rows.
drop policy if exists watchlist_own on public.watchlist;
create policy watchlist_own on public.watchlist for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists favorites_own on public.favorites;
create policy favorites_own on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists progress_own on public.watch_progress;
create policy progress_own on public.watch_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ───────────── explicit grants ─────────────
-- Some Supabase projects no longer expose new tables to the API automatically, so grant what the app needs.
-- RLS above still decides which rows each role can actually see or change.
grant usage on schema public to anon, authenticated;
grant select on public.genres, public.titles, public.title_genres, public.episodes,
  public.video_sources, public.subtitles to anon, authenticated;
grant insert, update, delete on public.genres, public.titles, public.title_genres, public.episodes,
  public.video_sources, public.subtitles to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.watchlist, public.favorites, public.watch_progress to authenticated;

-- ───────────── starter genres ─────────────
insert into public.genres (name, slug) values
  ('Action','action'),('Adventure','adventure'),('Animation','animation'),('Comedy','comedy'),
  ('Crime','crime'),('Documentary','documentary'),('Drama','drama'),('Family','family'),
  ('Fantasy','fantasy'),('Horror','horror'),('Mystery','mystery'),('Romance','romance'),
  ('Sci-Fi','sci-fi'),('Thriller','thriller'),('War','war'),
  ('Afrobeats','afrobeats'),('Gospel','gospel'),('Hip-Hop','hip-hop'),('Pop','pop'),('Benga','benga')
on conflict (slug) do nothing;

-- ───────────── FIRST ADMIN (run AFTER you create your account in the app) ─────────────
-- update public.profiles set role = 'admin' where email = 'YOUR-EMAIL-HERE';

-- Admin analytics: most-watched titles (admins only; aggregates, no per-user data).
create or replace function public.admin_top_titles(p_limit int default 10)
returns table (title_id uuid, title text, kind text, viewers bigint, completions bigint)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return query
    select t.id, t.title, t.kind::text, count(distinct w.user_id), count(*) filter (where w.completed)
    from public.watch_progress w join public.titles t on t.id = w.title_id
    group by t.id, t.title, t.kind
    order by count(distinct w.user_id) desc, count(*) desc
    limit greatest(least(p_limit, 50), 1);
end $$;
revoke all on function public.admin_top_titles(int) from public, anon;
grant execute on function public.admin_top_titles(int) to authenticated;

-- Uploads from the admin's phone: public-read bucket, admin-only writes (50 MB = free-plan cap).
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;
drop policy if exists media_admin_insert on storage.objects;
create policy media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_update on storage.objects;
create policy media_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_delete on storage.objects;
create policy media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());
