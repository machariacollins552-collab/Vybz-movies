import { Platform } from 'react-native';

export const colors = {
  bg: '#0A0A0A',
  surface: '#181818',
  surface2: '#2A2A2A',
  border: '#333333',
  text: '#F5F5F5',
  muted: '#A3A3A3',
  accent: '#E50914',
  accentText: '#FFFFFF',
  gold: '#F5C518',
  danger: '#FF5A4F',
  success: '#46D369',
  scrim: 'rgba(0,0,0,0.75)',
};

// Bold sans-serif headings (cinematic streaming look)
export const serif = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
}) as string;

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 };

export const TMDB_IMG = 'https://image.tmdb.org/t/p';
