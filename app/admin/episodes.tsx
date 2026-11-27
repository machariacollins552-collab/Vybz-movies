import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Field } from '@/components/Form';
import { Button, Empty, ErrorState, IconButton, Loading, text } from '@/components/ui';
import { deleteEpisode, fetchEpisodes, fetchSources, fetchSubtitles, fetchTitle, saveEpisode } from '@/lib/api';
import { formatSources, formatSubtitles, parseSources, parseSubtitles } from '@/lib/admin';
import { confirmAction } from '@/lib/confirm';
import { colors, radius } from '@/lib/theme';
import type { Episode } from '@/lib/types';

interface Draft {
  id?: string;
  season: string;
  number: string;
  name: string;
  overview: string;
  runtime: string;
  sources: string;
  subs: string;
}

export default function Episodes() {
  const { titleId } = useLocalSearchParams<{ titleId: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const title = useQuery({ queryKey: ['title', titleId], queryFn: () => fetchTitle(titleId!), enabled: !!titleId });
  const eps = useQuery({ queryKey: ['episodes', titleId], queryFn: () => fetchEpisodes(titleId!), enabled: !!titleId });
  const remove = useMutation({
    mutationFn: deleteEpisode,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['episodes'] }),
  });

  const startNew = () => {
    const last = eps.data?.[eps.data.length - 1];
    setErrors([]);
    setDraft({ season: String(last?.season_number ?? 1), number: String((last?.episode_number ?? 0) + 1), name: '', overview: '', runtime: '', sources: '', subs: '' });
  };

  const startEdit = async (e: Episode) => {
    setErrors([]);
    const [src, subs] = await Promise.all([fetchSources({ episodeId: e.id }), fetchSubtitles({ episodeId: e.id })]);
    setDraft({
      id: e.id, season: String(e.season_number), number: String(e.episode_number), name: e.name, overview: e.overview ?? '',
      runtime: e.runtime_minutes != null ? String(e.runtime_minutes) : '', sources: formatSources(src), subs: formatSubtitles(subs),
    });
  };

  const save = async () => {
    if (!draft) return;
    const errs: string[] = [];
    const season = Number(draft.season);
    const number = Number(draft.number);
    if (!Number.isInteger(season) || season < 0) errs.push('Season must be a whole number.');
    if (!Number.isInteger(number) || number < 0) errs.push('Episode number must be a whole number.');
    if (!draft.name.trim()) errs.push('Episode name is required.');
    const runtime = draft.runtime.trim() === '' ? null : Number(draft.runtime);
    if (runtime != null && (!Number.isInteger(runtime) || runtime < 0)) errs.push('Minutes must be a whole number.');
    const src = parseSources(draft.sources);
    const subs = parseSubtitles(draft.subs);
    errs.push(...src.errors, ...subs.errors);
    if (!src.items.length && !src.errors.length) errs.push('Add at least one video link for this episode.');
    setErrors(errs);
    if (errs.length) return;
    setBusy(true);
    try {
      await saveEpisode(
        titleId!,
        { id: draft.id, season_number: season, episode_number: number, name: draft.name.trim(), overview: draft.overview.trim() || null, runtime_minutes: runtime },
        src.items,
        subs.items
      );
      await qc.invalidateQueries({ queryKey: ['episodes'] });
      await qc.invalidateQueries({ queryKey: ['sources'] });
      setDraft(null);
    } catch (e) {
      const msg = (e as Error).message;
      setErrors([msg.includes('duplicate') ? 'That season and episode number already exists.' : msg]);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (e: Episode) => {
    if (await confirmAction(`Delete episode ${e.episode_number}?`, `“${e.name}” and its video links will be removed.`, 'Delete')) remove.mutate(e.id);
  };

  const set = (k: keyof Draft, v: string) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={() => (draft ? setDraft(null) : router.back())} />
        <View style={{ flex: 1 }}>
          <Text style={text.h2} numberOfLines={1}>{draft ? (draft.id ? 'Edit episode' : 'New episode') : 'Episodes'}</Text>
          <Text style={text.muted} numberOfLines={1}>{title.data?.title}</Text>
        </View>
        {!draft ? <Button label="Add episode" icon="add" onPress={startNew} style={{ minHeight: 44 }} /> : null}
      </View>

      {draft ? (
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Field label="Season" value={draft.season} onChangeText={(v) => set('season', v)} keyboardType="number-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Episode" value={draft.number} onChangeText={(v) => set('number', v)} keyboardType="number-pad" /></View>
            <View style={{ flex: 1 }}><Field label="Minutes" value={draft.runtime} onChangeText={(v) => set('runtime', v)} keyboardType="number-pad" /></View>
          </View>
          <Field label="Name *" value={draft.name} onChangeText={(v) => set('name', v)} autoCapitalize="words" />
          <Field label="Description" value={draft.overview} onChangeText={(v) => set('overview', v)} multiline autoCapitalize="sentences" />
          <Field label="Video links *" value={draft.sources} onChangeText={(v) => set('sources', v)} multiline placeholder={'720p | https://…/s1e1-720.mp4'} hint="One per line as  quality | https link (.mp4 or .m3u8)." />
          <Field label="Subtitles" value={draft.subs} onChangeText={(v) => set('subs', v)} multiline placeholder={'en | English | https://…/s1e1.en.vtt'} hint="One per line as  language | label | https link to .vtt." />
          {errors.length ? (
            <View style={styles.errors}>{errors.map((e) => <Text key={e} style={{ color: colors.danger, lineHeight: 20 }}>• {e}</Text>)}</View>
          ) : null}
          <Button label="Save episode" onPress={save} busy={busy} />
        </ScrollView>
      ) : eps.isLoading ? (
        <Loading />
      ) : eps.error ? (
        <ErrorState message={(eps.error as Error).message} onRetry={() => eps.refetch()} />
      ) : !eps.data?.length ? (
        <Empty title="No episodes yet" body="Add the first episode to make this series playable." action={<Button label="Add episode" icon="add" onPress={startNew} />} />
      ) : (
        <ScrollView contentContainerStyle={styles.wrap}>
          {eps.data.map((e) => (
            <Card key={e.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700' }}>SEASON {e.season_number} · EPISODE {e.episode_number}</Text>
                  <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', marginTop: 2 }} numberOfLines={1}>{e.name}</Text>
                </View>
                <IconButton icon="create-outline" label="Edit episode" onPress={() => startEdit(e)} />
                <IconButton icon="trash-outline" label="Delete episode" onPress={() => onDelete(e)} />
              </View>
            </Card>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  wrap: { padding: 16, paddingBottom: 80, maxWidth: 720, width: '100%', alignSelf: 'center' },
  errors: { backgroundColor: 'rgba(229,115,106,0.12)', borderRadius: radius.md, padding: 14, marginBottom: 12, gap: 4 },
});
