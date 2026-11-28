import React, { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from './ui';
import { fetchSources } from '@/lib/api';
import { canDownloadToDevice, downloadTitle, isDownloadable, removeDownload, useDownloads } from '@/lib/downloads';
import { getSettings } from '@/lib/settings';
import { colors } from '@/lib/theme';
import { pickDefaultQuality } from '@/lib/util';
import type { Title } from '@/lib/types';

/** Shown only when the admin allowed downloads for this title (movies and songs). */
export function DownloadButton({ title }: { title: Title }) {
  const router = useRouter();
  const downloads = useDownloads();
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!title.allow_download || title.kind === 'series') return null;
  const saved = downloads.some((d) => d.titleId === title.id);

  if (saved) {
    return <Button label="Downloaded" icon="checkmark-circle" variant="ghost" onPress={() => router.push('/downloads')} />;
  }
  if (!canDownloadToDevice) return null; // offline files need the Android app

  const start = async () => {
    setErr(null);
    setPct(0);
    try {
      const all = (await fetchSources({ titleId: title.id })).filter((s) => isDownloadable(s.url));
      const src = pickDefaultQuality(all, getSettings().dataSaver);
      if (!src) throw new Error('This title has no direct video file to download.');
      await downloadTitle({ titleId: title.id, title: title.title, poster: title.poster_url, kind: title.kind }, src.url, setPct);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setPct(null);
    }
  };

  return (
    <>
      <Button
        label={pct != null ? `Downloading ${Math.round(pct * 100)}%` : 'Download'}
        icon="download-outline"
        variant="ghost"
        busy={false}
        disabled={pct != null}
        onPress={start}
      />
      {err ? <Text style={{ color: colors.danger, fontSize: 13 }}>{err}</Text> : null}
    </>
  );
}
