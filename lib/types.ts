export type Kind = 'movie' | 'series' | 'song';

export interface Genre {
  id: string;
  name: string;
  slug: string;
}

export interface CastMember {
  name: string;
  role?: string;
  photo?: string;
}

export interface Title {
  id: string;
  kind: Kind;
  title: string;
  overview: string | null;
  poster_url: string | null;
  backdrop_url: string | null;
  release_date: string | null;
  rating: number | null;
  runtime_minutes: number | null;
  cast_members: CastMember[];
  trailer_youtube_id: string | null;
  tmdb_id: number | null;
  is_published: boolean;
  is_featured: boolean;
  allow_download: boolean;
  created_at: string;
  genres: Genre[];
}

export interface Episode {
  id: string;
  title_id: string;
  season_number: number;
  episode_number: number;
  name: string;
  overview: string | null;
  runtime_minutes: number | null;
  still_url: string | null;
}

export interface VideoSource {
  id: string;
  title_id: string | null;
  episode_id: string | null;
  quality: string;
  url: string;
}

export interface Subtitle {
  id: string;
  title_id: string | null;
  episode_id: string | null;
  language: string;
  label: string;
  url: string;
}

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  role: 'viewer' | 'admin';
  created_at: string;
}

export interface Progress {
  id: string;
  title_id: string;
  episode_id: string | null;
  position_seconds: number;
  duration_seconds: number;
  completed: boolean;
  updated_at: string;
  title?: Title;
  episode?: Episode | null;
}

export const KIND_LABEL: Record<Kind, string> = {
  movie: 'Movies',
  series: 'Series',
  song: 'Songs',
};
