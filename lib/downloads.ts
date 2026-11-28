import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export interface DownloadItem {
  titleId: string;
  title: string;
  poster: string | null;
  kind: string;
  uri: string; // file:// on the device
  bytes: number;
  savedAt: string;
}

const KEY = 'vybe.downloads.v1';
let items: DownloadItem[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) {
      try {
        items = JSON.parse(raw);
        emit();
      } catch {
        /* ignore corrupt value */
      }
    }
  })
  .catch(() => {});

const persist = () => AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => {});

/** Real file downloads only work in the Android/iOS app. */
export const canDownloadToDevice = Platform.OS !== 'web';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const fs = () => require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');

function ext(url: string) {
  const m = url.split('?')[0].match(/\.(mp4|m4v|webm|mov|mp3|m4a|aac|ogg|wav)$/i);
  return m ? m[1].toLowerCase() : 'mp4';
}

export function isDownloadable(url: string) {
  return /^https:\/\//i.test(url) && !/\.m3u8(\?|$)/i.test(url);
}

export async function downloadTitle(
  meta: { titleId: string; title: string; poster: string | null; kind: string },
  url: string,
  onProgress?: (fraction: number) => void
): Promise<DownloadItem> {
  const F = fs();
  const dir = `${F.documentDirectory}downloads/`;
  await F.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const target = `${dir}${meta.titleId}.${ext(url)}`;
  const task = F.createDownloadResumable(url, target, {}, (p) => {
    if (p.totalBytesExpectedToWrite > 0) onProgress?.(p.totalBytesWritten / p.totalBytesExpectedToWrite);
  });
  const res = await task.downloadAsync();
  if (!res || res.status < 200 || res.status >= 300) {
    await F.deleteAsync(target, { idempotent: true }).catch(() => {});
    throw new Error('The download failed. Check your connection and try again.');
  }
  const info = await F.getInfoAsync(res.uri);
  const item: DownloadItem = {
    ...meta,
    uri: res.uri,
    bytes: info.exists && 'size' in info ? info.size : 0,
    savedAt: new Date().toISOString(),
  };
  items = [item, ...items.filter((d) => d.titleId !== meta.titleId)];
  persist();
  emit();
  return item;
}

export async function removeDownload(titleId: string) {
  const d = items.find((x) => x.titleId === titleId);
  if (d) await fs().deleteAsync(d.uri, { idempotent: true }).catch(() => {});
  items = items.filter((x) => x.titleId !== titleId);
  persist();
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => items;

export function useDownloads() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function fmtBytes(b: number) {
  if (b > 1e9) return (b / 1e9).toFixed(1) + ' GB';
  if (b > 1e6) return Math.round(b / 1e6) + ' MB';
  return Math.max(1, Math.round(b / 1e3)) + ' KB';
}
