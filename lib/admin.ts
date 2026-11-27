import type { CastMember, Subtitle, VideoSource } from './types';
import { isHttps } from './util';

export interface Parsed<T> {
  items: T[];
  errors: string[];
}

const lines = (s: string) =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/** One video link per line:  "720p | https://cdn.example.com/movie-720.mp4"  (a bare https link means "Auto") */
export function parseSources(input: string): Parsed<{ quality: string; url: string }> {
  const items: { quality: string; url: string }[] = [];
  const errors: string[] = [];
  lines(input).forEach((line, i) => {
    const parts = line.split('|').map((p) => p.trim());
    const [quality, url] = parts.length === 1 ? ['Auto', parts[0]] : [parts[0], parts[1]];
    if (!url || !isHttps(url)) errors.push(`Video line ${i + 1}: link must start with https://`);
    else if (!quality) errors.push(`Video line ${i + 1}: add a quality label such as 720p`);
    else items.push({ quality, url });
  });
  const seen = new Set<string>();
  for (const it of items) {
    const k = it.quality.toLowerCase();
    if (seen.has(k)) errors.push(`Two video links share the quality "${it.quality}"`);
    seen.add(k);
  }
  return { items, errors };
}

/** One subtitle per line:  "en | English | https://cdn.example.com/movie.en.vtt" */
export function parseSubtitles(input: string): Parsed<{ language: string; label: string; url: string }> {
  const items: { language: string; label: string; url: string }[] = [];
  const errors: string[] = [];
  lines(input).forEach((line, i) => {
    const [language, label, url] = line.split('|').map((p) => p.trim());
    if (!language || !label || !url) errors.push(`Subtitle line ${i + 1}: use  language | label | https link`);
    else if (!isHttps(url)) errors.push(`Subtitle line ${i + 1}: link must start with https://`);
    else items.push({ language, label, url });
  });
  return { items, errors };
}

/** One person per line:  "Lupita Nyong'o | Nakia" */
export function parseCast(input: string): { name: string; role?: string }[] {
  return lines(input).map((line) => {
    const [name, role] = line.split('|').map((p) => p.trim());
    return role ? { name, role } : { name };
  });
}

export const formatSources = (s: Pick<VideoSource, 'quality' | 'url'>[]) => s.map((x) => `${x.quality} | ${x.url}`).join('\n');
export const formatSubtitles = (s: Pick<Subtitle, 'language' | 'label' | 'url'>[]) =>
  s.map((x) => `${x.language} | ${x.label} | ${x.url}`).join('\n');
export const formatCast = (c: CastMember[]) => c.map((x) => (x.role ? `${x.name} | ${x.role}` : x.name)).join('\n');

export function validDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
