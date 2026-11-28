import { useWindowDimensions } from 'react-native';

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const content = width - (wide ? 80 : 0); // 80px = side rail on wide screens
  const gutter = wide ? 32 : 16;
  const gap = 12;
  const cols = Math.max(2, Math.floor((content - gutter * 2 + gap) / ((wide ? 170 : 116) + gap)));
  const cardW = Math.floor((content - gutter * 2 - gap * (cols - 1)) / cols);
  return { width, height, wide, content, gutter, gap, cols, cardW, posterW: wide ? 170 : 128 };
}

export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export function fmtTime(sec: number) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`;
}

export function fmtRuntime(min: number | null | undefined) {
  if (!min) return '';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** "1080p" -> 1080, "Auto" -> 0 (kept first), anything else -> 1 */
export function qualityRank(q: string) {
  const m = q.match(/(\d{3,4})/);
  if (m) return Number(m[1]);
  return /auto/i.test(q) ? 100000 : 1;
}

export function pickDefaultQuality<T extends { quality: string }>(sources: T[], dataSaver = false): T | undefined {
  if (!sources.length) return undefined;
  const sorted = [...sources].sort((a, b) => qualityRank(b.quality) - qualityRank(a.quality));
  if (dataSaver) {
    const low = sorted.filter((s) => !/auto/i.test(s.quality) && qualityRank(s.quality) <= 480);
    if (low.length) return low[0];
    const fixed = sorted.filter((s) => !/auto/i.test(s.quality));
    if (fixed.length) return fixed[fixed.length - 1];
  }
  const auto = sorted.find((s) => /auto/i.test(s.quality));
  if (auto) return auto;
  return sorted.find((s) => qualityRank(s.quality) <= 720) ?? sorted[sorted.length - 1];
}

export function isHls(url: string) {
  return /\.m3u8(\?|$)/i.test(url);
}

export function isHttps(url: string) {
  return /^https:\/\/\S+$/i.test(url.trim());
}

export function year(date: string | null | undefined) {
  return date ? date.slice(0, 4) : '';
}
