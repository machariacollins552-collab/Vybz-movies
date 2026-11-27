import { Platform } from 'react-native';

export const colors = {
  bg: '#0C1816',
  surface: '#14262A',
  surface2: '#1B3236',
  border: '#24403F',
  text: '#F4EFEA',
  muted: '#9AAAA6',
  accent: '#E8A58C',
  accentText: '#1A0F0B',
  danger: '#E5736A',
  success: '#7CC9A0',
  scrim: 'rgba(8,16,15,0.72)',
};

export const serif = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia, "Times New Roman", serif',
}) as string;

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 };

export const TMDB_IMG = 'https://image.tmdb.org/t/p';
