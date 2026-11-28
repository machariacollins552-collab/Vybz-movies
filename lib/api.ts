import { supabase } from './supabase';
import type { Episode, Genre, Kind, Profile, Progress, Subtitle, Title, VideoSource } from './types';

const TITLE_COLS = '*, title_genres(genre:genres(id,name,slug))';

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function shape(row: any): Title {
  const { title_genres, ...rest } = row;
  return {
    ...rest,
    cast_members: rest.cast_members ?? [],
    genres: (title_genres ?? []).map((g: any) => g.genre).filter(Boolean),
  } as Title;
}

/** Strip characters that would break a PostgREST filter expression. */
function cleanQuery(q: string) {
  return q.replace(/[%,()*\\]/g, ' ').trim();
}

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// ───────────── catalogue ─────────────
export interface TitleQuery {
  kind?: Kind;
  genreId?: string;
  q?: string;
  featured?: boolean;
  sort?: 'new' | 'rating';
  limit?: number;
}

export async function fetchTitles(o: TitleQuery = {}): Promise<Title[]> {
  const cols = o.genreId ? '*, title_genres!inner(genre_id)' : TITLE_COLS;
  let req: any = supabase.from('titles').select(cols);
  if (o.kind) req = req.eq('kind', o.kind);
  if (o.genreId) req = req.eq('title_genres.genre_id', o.genreId);
  if (o.featured) req = req.eq('is_featured', true);
  const q = o.q ? cleanQuery(o.q) : '';
  if (q) req = req.or(`title.ilike.%${q}%,overview.ilike.%${q}%`);
  req = o.sort === 'rating'
    ? req.order('rating', { ascending: false, nullsFirst: false })
    : req.order('created_at', { ascending: false });
  const { data, error } = await req.limit(o.limit ?? 40);
  fail(error);
  return (data ?? []).map(shape);
}

export async function fetchTitle(id: string): Promise<Title> {
  const { data, error } = await supabase.from('titles').select(TITLE_COLS).eq('id', id).single();
  fail(error);
  return shape(data);
}

export async function fetchRelated(t: Title): Promise<Title[]> {
  const ids = t.genres.map((g) => g.id);
  if (!ids.length) {
    return (await fetchTitles({ kind: t.kind, limit: 20 })).filter((x) => x.id !== t.id);
  }
  const { data, error } = await supabase
    .from('titles')
    .select('*, title_genres!inner(genre_id)')
    .in('title_genres.genre_id', ids)
    .neq('id', t.id)
    .limit(40);
  fail(error);
  const seen = new Set<string>();
  return (data ?? []).map(shape).filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true))).slice(0, 20);
}

export async function fetchGenres(): Promise<Genre[]> {
  const { data, error } = await supabase.from('genres').select('*').order('name');
  fail(error);
  return (data ?? []) as Genre[];
}

export async function fetchEpisodes(titleId: string): Promise<Episode[]> {
  const { data, error } = await supabase
    .from('episodes')
    .select('*')
    .eq('title_id', titleId)
    .order('season_number')
    .order('episode_number');
  fail(error);
  return (data ?? []) as Episode[];
}

export interface Target {
  titleId?: string;
  episodeId?: string;
}

export async function fetchSources(t: Target): Promise<VideoSource[]> {
  const col = t.episodeId ? 'episode_id' : 'title_id';
  const { data, error } = await supabase.from('video_sources').select('*').eq(col, (t.episodeId ?? t.titleId)!);
  fail(error);
  return (data ?? []) as VideoSource[];
}

export async function fetchSubtitles(t: Target): Promise<Subtitle[]> {
  const col = t.episodeId ? 'episode_id' : 'title_id';
  const { data, error } = await supabase.from('subtitles').select('*').eq(col, (t.episodeId ?? t.titleId)!);
  fail(error);
  return (data ?? []) as Subtitle[];
}

// ───────────── watchlist & favourites ─────────────
export type LibTable = 'watchlist' | 'favorites';

export async function fetchLibraryIds(table: LibTable): Promise<string[]> {
  const { data, error } = await supabase.from(table).select('title_id');
  fail(error);
  return (data ?? []).map((r: any) => r.title_id);
}

export async function fetchLibraryTitles(table: LibTable): Promise<Title[]> {
  const { data, error } = await supabase
    .from(table)
    .select(`created_at, title:titles(${TITLE_COLS})`)
    .order('created_at', { ascending: false });
  fail(error);
  return (data ?? []).map((r: any) => r.title).filter(Boolean).map(shape);
}

export async function setLibrary(table: LibTable, titleId: string, on: boolean) {
  if (on) {
    const { error } = await supabase.from(table).upsert({ title_id: titleId }, { onConflict: 'user_id,title_id' });
    fail(error);
  } else {
    const { error } = await supabase.from(table).delete().eq('title_id', titleId);
    fail(error);
  }
}

// ───────────── progress, continue watching, history ─────────────
export async function saveProgress(titleId: string, episodeId: string | null, pos: number, dur: number) {
  const { error } = await supabase.rpc('save_progress', {
    p_title: titleId,
    p_episode: episodeId,
    p_position: Math.floor(pos),
    p_duration: Math.floor(dur),
  });
  fail(error);
}

export async function fetchProgress(titleId: string, episodeId?: string | null): Promise<Progress | null> {
  let req = supabase.from('watch_progress').select('*').eq('title_id', titleId);
  req = episodeId ? req.eq('episode_id', episodeId) : req.is('episode_id', null);
  const { data, error } = await req.maybeSingle();
  fail(error);
  return (data as Progress) ?? null;
}

async function fetchProgressRows(limit: number): Promise<Progress[]> {
  const { data, error } = await supabase
    .from('watch_progress')
    .select(`*, title:titles(${TITLE_COLS}), episode:episodes(*)`)
    .order('updated_at', { ascending: false })
    .limit(limit);
  fail(error);
  return (data ?? []).map((r: any) => ({ ...r, title: r.title ? shape(r.title) : undefined }));
}

export async function fetchContinueWatching(): Promise<Progress[]> {
  const rows = await fetchProgressRows(60);
  const seen = new Set<string>();
  return rows
    .filter((r) => r.title && !r.completed && r.position_seconds > 15)
    .filter((r) => (seen.has(r.title_id) ? false : (seen.add(r.title_id), true)))
    .slice(0, 20);
}

export const fetchHistory = () => fetchProgressRows(100);

export async function clearHistory() {
  const { error } = await supabase.from('watch_progress').delete().not('id', 'is', null);
  fail(error);
}

// ───────────── profile ─────────────
export async function updateProfile(userId: string, patch: { display_name?: string; avatar_url?: string | null }) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  fail(error);
}

// ───────────── admin ─────────────
export interface TitleInput {
  id?: string;
  kind: Kind;
  title: string;
  overview: string | null;
  poster_url: string | null;
  backdrop_url: string | null;
  release_date: string | null;
  rating: number | null;
  runtime_minutes: number | null;
  cast_members: { name: string; role?: string }[];
  trailer_youtube_id: string | null;
  tmdb_id: number | null;
  is_published: boolean;
  is_featured: boolean;
  allow_download: boolean;
}

export interface SourceInput { quality: string; url: string }
export interface SubtitleInput { language: string; label: string; url: string }

async function replaceMedia(target: Target, sources: SourceInput[], subs: SubtitleInput[]) {
  const col = target.episodeId ? 'episode_id' : 'title_id';
  const val = (target.episodeId ?? target.titleId)!;
  fail((await supabase.from('video_sources').delete().eq(col, val)).error);
  fail((await supabase.from('subtitles').delete().eq(col, val)).error);
  if (sources.length) {
    fail((await supabase.from('video_sources').insert(sources.map((s) => ({ ...s, [col]: val })))).error);
  }
  if (subs.length) {
    fail((await supabase.from('subtitles').insert(subs.map((s) => ({ ...s, [col]: val })))).error);
  }
}

export async function saveTitle(
  input: TitleInput,
  genreNames: string[],
  sources: SourceInput[],
  subs: SubtitleInput[]
): Promise<string> {
  const { id, ...fields } = input;
  const { data, error } = id
    ? await supabase.from('titles').update(fields).eq('id', id).select('id').single()
    : await supabase.from('titles').insert(fields).select('id').single();
  fail(error);
  const titleId = (data as any).id as string;

  // genres: create missing ones, then replace the link rows
  const names = [...new Set(genreNames.map((n) => n.trim()).filter(Boolean))];
  fail((await supabase.from('title_genres').delete().eq('title_id', titleId)).error);
  if (names.length) {
    const rows = names.map((name) => ({ name, slug: slugify(name) }));
    fail((await supabase.from('genres').upsert(rows, { onConflict: 'slug', ignoreDuplicates: true })).error);
    const { data: gs, error: ge } = await supabase.from('genres').select('id').in('slug', rows.map((r) => r.slug));
    fail(ge);
    fail((await supabase.from('title_genres').insert((gs ?? []).map((g: any) => ({ title_id: titleId, genre_id: g.id })))).error);
  }
  await replaceMedia({ titleId }, sources, subs);
  return titleId;
}

export async function deleteTitle(id: string) {
  fail((await supabase.from('titles').delete().eq('id', id)).error);
}

export async function setPublished(id: string, value: boolean) {
  fail((await supabase.from('titles').update({ is_published: value }).eq('id', id)).error);
}

export async function saveEpisode(
  titleId: string,
  ep: { id?: string; season_number: number; episode_number: number; name: string; overview: string | null; runtime_minutes: number | null },
  sources: SourceInput[],
  subs: SubtitleInput[]
) {
  const { id, ...fields } = ep;
  const { data, error } = id
    ? await supabase.from('episodes').update(fields).eq('id', id).select('id').single()
    : await supabase.from('episodes').insert({ ...fields, title_id: titleId }).select('id').single();
  fail(error);
  await replaceMedia({ episodeId: (data as any).id }, sources, subs);
}

export async function deleteEpisode(id: string) {
  fail((await supabase.from('episodes').delete().eq('id', id)).error);
}

export async function fetchAdminStats() {
  const count = async (table: string, filter?: (q: any) => any) => {
    let q: any = supabase.from(table).select('*', { count: 'exact', head: true });
    if (filter) q = filter(q);
    const { count: c, error } = await q;
    fail(error);
    return c ?? 0;
  };
  const [movies, series, songs, users, drafts] = await Promise.all([
    count('titles', (q) => q.eq('kind', 'movie')),
    count('titles', (q) => q.eq('kind', 'series')),
    count('titles', (q) => q.eq('kind', 'song')),
    count('profiles'),
    count('titles', (q) => q.eq('is_published', false)),
  ]);
  return { movies, series, songs, users, drafts };
}

export async function fetchUsers(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(200);
  fail(error);
  return (data ?? []) as Profile[];
}

export async function setUserRole(userId: string, role: 'viewer' | 'admin') {
  const { error } = await supabase.rpc('set_user_role', { p_user: userId, p_role: role });
  fail(error);
}

// ───────────── TMDB import (optional, free key) ─────────────
const TMDB_KEY = process.env.EXPO_PUBLIC_TMDB_KEY ?? '';
export const tmdbEnabled = TMDB_KEY.length > 10;

export interface TmdbHit { id: number; kind: 'movie' | 'series'; title: string; year: string; poster: string | null }

async function tmdb(path: string, params: Record<string, string> = {}) {
  const qs = new URLSearchParams({ api_key: TMDB_KEY, language: 'en-US', ...params }).toString();
  const res = await fetch(`https://api.themoviedb.org/3${path}?${qs}`);
  if (!res.ok) throw new Error(`TMDB error ${res.status}`);
  return res.json();
}

export async function tmdbSearch(q: string): Promise<TmdbHit[]> {
  const json = await tmdb('/search/multi', { query: q, include_adult: 'false' });
  return (json.results ?? [])
    .filter((r: any) => r.media_type === 'movie' || r.media_type === 'tv')
    .slice(0, 10)
    .map((r: any) => ({
      id: r.id,
      kind: r.media_type === 'tv' ? 'series' : 'movie',
      title: r.title ?? r.name,
      year: (r.release_date ?? r.first_air_date ?? '').slice(0, 4),
      poster: r.poster_path ? `https://image.tmdb.org/t/p/w185${r.poster_path}` : null,
    }));
}

export async function tmdbDetails(hit: TmdbHit) {
  const json = await tmdb(`/${hit.kind === 'series' ? 'tv' : 'movie'}/${hit.id}`, {
    append_to_response: 'credits,videos',
  });
  const trailer = (json.videos?.results ?? []).find((v: any) => v.site === 'YouTube' && v.type === 'Trailer');
  return {
    kind: hit.kind,
    title: (json.title ?? json.name ?? '') as string,
    overview: (json.overview ?? '') as string,
    poster_url: json.poster_path ? `https://image.tmdb.org/t/p/w500${json.poster_path}` : '',
    backdrop_url: json.backdrop_path ? `https://image.tmdb.org/t/p/w1280${json.backdrop_path}` : '',
    release_date: (json.release_date ?? json.first_air_date ?? '') as string,
    rating: json.vote_average ? Number(json.vote_average).toFixed(1) : '',
    runtime: String(json.runtime ?? json.episode_run_time?.[0] ?? ''),
    genres: (json.genres ?? []).map((g: any) => g.name).join(', '),
    cast: (json.credits?.cast ?? []).slice(0, 12).map((c: any) => `${c.name} | ${c.character ?? ''}`).join('\n'),
    trailer: (trailer?.key ?? '') as string,
    tmdb_id: hit.id,
  };
}

export async function clearWatchHistory(userId: string) {
  const { error } = await supabase.from('watch_progress').delete().eq('user_id', userId);
  if (error) fail(error);
}

export interface TopWatched { title_id: string; title: string; kind: string; viewers: number; completions: number }
export async function fetchTopWatched(limit = 10): Promise<TopWatched[]> {
  const { data, error } = await supabase.rpc('admin_top_titles', { p_limit: limit });
  fail(error);
  return (data ?? []) as TopWatched[];
}
