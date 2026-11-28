import { useCallback, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Settings {
  /** When an episode ends, start the next one automatically. */
  autoplayNext: boolean;
  /** Turn on subtitles (English if available) when a video opens. */
  subtitlesByDefault: boolean;
  /** Start videos at a lower quality to use less mobile data. */
  dataSaver: boolean;
}

const DEFAULTS: Settings = { autoplayNext: true, subtitlesByDefault: false, dataSaver: false };
const KEY = 'vybe.settings.v1';

let state: Settings = DEFAULTS;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// Load once at startup; screens re-render when it arrives.
AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    try {
      state = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
      emit();
    } catch {
      /* corrupt value: keep defaults */
    }
  })
  .catch(() => {});

export function getSettings(): Settings {
  return state;
}

export function updateSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch };
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const s = useSyncExternalStore(subscribe, getSettings, getSettings);
  const update = useCallback((patch: Partial<Settings>) => updateSettings(patch), []);
  return [s, update];
}
