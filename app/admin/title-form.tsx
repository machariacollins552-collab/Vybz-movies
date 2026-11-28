import React, { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card, Field, Toggle } from '@/components/Form';
import { UploadButton } from '@/components/UploadButton';
import { Button, Chip, ErrorState, IconButton, Loading, text } from '@/components/ui';
import {
  fetchSources, fetchSubtitles, fetchTitle, saveTitle, tmdbDetails, tmdbEnabled, tmdbSearch,
  type TmdbHit,
} from '@/lib/api';
import { formatCast, formatSources, formatSubtitles, parseCast, parseSources, parseSubtitles, validDate } from '@/lib/admin';
import { useAuth } from '@/lib/auth';
import { colors, radius } from '@/lib/theme';
import { KIND_LABEL, type Kind } from '@/lib/types';
import { isHttps, parseYouTubeId } from '@/lib/util';

const EMPTY = {
  kind: 'movie' as Kind, title: '', overview: '', poster: '', backdrop: '', date: '', rating: '', runtime: '',
  genres: '', cast: '', trailer: '', sources: '', subs: '', published: true, featured: false, allowDownload: false, tmdbId: null as number | null,
};

export default function TitleForm() {
  const { id, kind: presetKind } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { session } = useAuth();
  const [f, setF] = useState(() => ({
    ...EMPTY,
    kind: (['movie', 'series', 'song'].includes(presetKind ?? '') ? presetKind : 'movie') as Kind,
  }));
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => setF((p) => ({ ...p, [k]: v }));

  // ── load when editing
  const existing = useQuery({
    queryKey: ['admin-title', id],
    enabled: !!id,
    queryFn: async () => {
      const [t, src, subs] = await Promise.all([fetchTitle(id!), fetchSources({ titleId: id }), fetchSubtitles({ titleId: id })]);
      return { t, src, subs };
    },
  });
  useEffect(() => {
    if (!existing.data) return;
    const { t, src, subs } = existing.data;
    setF({
      kind: t.kind, title: t.title, overview: t.overview ?? '', poster: t.poster_url ?? '', backdrop: t.backdrop_url ?? '',
      date: t.release_date ?? '', rating: t.rating != null ? String(t.rating) : '', runtime: t.runtime_minutes != null ? String(t.runtime_minutes) : '',
      genres: t.genres.map((g) => g.name).join(', '), cast: formatCast(t.cast_members), trailer: t.trailer_youtube_id ?? '',
      sources: formatSources(src), subs: formatSubtitles(subs), published: t.is_published, featured: t.is_featured, allowDownload: t.allow_download, tmdbId: t.tmdb_id,
    });
    setRights(true); // already in the catalogue
  }, [existing.data]);

  // ── TMDB import
  const [tq, setTq] = useState('');
  const [hits, setHits] = useState<TmdbHit[]>([]);
  const [tmdbBusy, setTmdbBusy] = useState(false);
  const [tmdbMsg, setTmdbMsg] = useState<string | null>(null);
  const search = async () => {
    if (!tq.trim()) return;
    setTmdbBusy(true);
    setTmdbMsg(null);
    try {
      const r = await tmdbSearch(tq.trim());
      setHits(r);
      if (!r.length) setTmdbMsg('No matches on TMDB.');
    } catch (e) {
      setTmdbMsg((e as Error).message);
    } finally {
      setTmdbBusy(false);
    }
  };
  const importHit = async (h: TmdbHit) => {
    setTmdbBusy(true);
    try {
      const d = await tmdbDetails(h);
      setF((p) => ({
        ...p, kind: d.kind, title: d.title, overview: d.overview, poster: d.poster_url, backdrop: d.backdrop_url,
        date: d.release_date, rating: d.rating, runtime: d.runtime, genres: d.genres, cast: d.cast, trailer: d.trailer, tmdbId: d.tmdb_id,
      }));
      setHits([]);
      setTmdbMsg('Imported. Review the fields, then add your video links below.');
    } catch (e) {
      setTmdbMsg((e as Error).message);
    } finally {
      setTmdbBusy(false);
    }
  };

  // ── save
  const submit = async () => {
    const errs: string[] = [];
    const isSeries = f.kind === 'series';
    if (!f.title.trim()) errs.push('Title is required.');
    if (f.poster.trim() && !isHttps(f.poster)) errs.push('Poster link must start with https://');
    if (f.backdrop.trim() && !isHttps(f.backdrop)) errs.push('Backdrop link must start with https://');
    if (f.date.trim() && !validDate(f.date.trim())) errs.push('Release date must look like 2024-08-31.');
    const rating = f.rating.trim() === '' ? null : Number(f.rating);
    if (rating != null && (Number.isNaN(rating) || rating < 0 || rating > 10)) errs.push('Rating must be between 0 and 10.');
    const runtime = f.runtime.trim() === '' ? null : Number(f.runtime);
    if (runtime != null && (!Number.isInteger(runtime) || runtime < 0)) errs.push('Runtime must be a whole number of minutes.');
    const trailer = f.trailer.trim() ? parseYouTubeId(f.trailer) : null;
    if (f.trailer.trim() && !trailer) errs.push('Trailer must be a YouTube link or 11-character video ID.');
    const src = isSeries ? { items: [], errors: [] } : parseSources(f.sources);
    const subs = isSeries ? { items: [], errors: [] } : parseSubtitles(f.subs);
    errs.push(...src.errors, ...subs.errors);
    if (!isSeries && f.published && !src.items.length) errs.push('Add at least one video link, or switch off “Published” to save a draft.');
    if (!rights) errs.push('Please confirm you have the rights to distribute this content.');
    setErrors(errs);
    if (errs.length) return;

    setBusy(true);
    try {
      const newId = await saveTitle(
        {
          id, kind: f.kind, title: f.title.trim(), overview: f.overview.trim() || null, poster_url: f.poster.trim() || null,
          backdrop_url: f.backdrop.trim() || null, release_date: f.date.trim() || null, rating, runtime_minutes: runtime,
          cast_members: parseCast(f.cast), trailer_youtube_id: trailer, tmdb_id: f.tmdbId, is_published: f.published, is_featured: f.featured, allow_download: f.allowDownload,
        },
        f.genres.split(','),
        src.items,
        subs.items
      );
      await qc.invalidateQueries();
      if (isSeries && !id) router.replace(`/admin/episodes?titleId=${newId}`);
      else router.back();
    } catch (e) {
      setErrors([(e as Error).message]);
    } finally {
      setBusy(false);
    }
  };

  if (id && existing.isLoading) return <Loading />;
  if (id && existing.error) return <ErrorState message={(existing.error as Error).message} onRetry={() => existing.refetch()} />;

  const isSeries = f.kind === 'series';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />
        <Text style={[text.h2, { flex: 1 }]}>{id ? 'Edit title' : 'Add title'}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <Text style={[text.label, { marginBottom: 8 }]}>Type</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          {(['movie', 'series', 'song'] as Kind[]).map((k) => (
            <Chip key={k} label={KIND_LABEL[k].replace(/s$/, '')} active={f.kind === k} onPress={() => set('kind', k)} />
          ))}
        </View>

        {tmdbEnabled && f.kind !== 'song' ? (
          <Card>
            <Text style={[text.label, { marginBottom: 8 }]}>Import details from TMDB (optional)</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput value={tq} onChangeText={setTq} onSubmitEditing={search} placeholder="Search a title" placeholderTextColor={colors.muted} style={[styles.inline, { flex: 1 }]} accessibilityLabel="Search TMDB" returnKeyType="search" />
              <Button label="Search" variant="ghost" onPress={search} busy={tmdbBusy} style={{ minHeight: 46 }} />
            </View>
            {tmdbMsg ? <Text style={[text.muted, { marginTop: 8 }]}>{tmdbMsg}</Text> : null}
            {hits.map((h) => (
              <Pressable key={`${h.kind}${h.id}`} onPress={() => importHit(h)} style={styles.hit} accessibilityRole="button">
                {h.poster ? <Image source={{ uri: h.poster }} style={{ width: 40, height: 60, borderRadius: 6 }} /> : <View style={{ width: 40, height: 60 }} />}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '600' }} numberOfLines={1}>{h.title}</Text>
                  <Text style={text.muted}>{h.kind === 'series' ? 'Series' : 'Movie'} {h.year ? `· ${h.year}` : ''}</Text>
                </View>
                <Ionicons name="download-outline" size={20} color={colors.accent} />
              </Pressable>
            ))}
          </Card>
        ) : null}

        <Field label="Title *" value={f.title} onChangeText={(v) => set('title', v)} autoCapitalize="words" />
        <Field label="Description" value={f.overview} onChangeText={(v) => set('overview', v)} multiline autoCapitalize="sentences" />
        <Field label="Poster image link" value={f.poster} onChangeText={(v) => set('poster', v)} placeholder="https://…" keyboardType="url" />
        <UploadButton kind="image" label="Choose poster from phone" onDone={(u) => set('poster', u)} />
        <Field label="Backdrop image link" value={f.backdrop} onChangeText={(v) => set('backdrop', v)} placeholder="https://…  (wide image for the banner)" keyboardType="url" />
        <UploadButton kind="image" label="Choose backdrop from phone" onDone={(u) => set('backdrop', u)} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1.3 }}><Field label="Release date" value={f.date} onChangeText={(v) => set('date', v)} placeholder="2024-08-31" /></View>
          <View style={{ flex: 1 }}><Field label="Rating (0–10)" value={f.rating} onChangeText={(v) => set('rating', v)} keyboardType="decimal-pad" /></View>
          <View style={{ flex: 1 }}><Field label="Minutes" value={f.runtime} onChangeText={(v) => set('runtime', v)} keyboardType="number-pad" /></View>
        </View>
        <Field label="Genres" value={f.genres} onChangeText={(v) => set('genres', v)} placeholder="Drama, Romance" hint="Separate with commas. New genres are created automatically." autoCapitalize="words" />
        <Field label="Cast" value={f.cast} onChangeText={(v) => set('cast', v)} multiline autoCapitalize="words" hint={'One person per line:  Name | Role'} />
        <Field label="Trailer (YouTube)" value={f.trailer} onChangeText={(v) => set('trailer', v)} placeholder="https://www.youtube.com/watch?v=…" keyboardType="url" />

        {isSeries ? (
          <Card>
            <Text style={{ color: colors.text, fontWeight: '600' }}>Episodes</Text>
            <Text style={[text.muted, { marginTop: 4, lineHeight: 18 }]}>
              Each episode has its own video links and subtitles. Save the series first, then add episodes from the list.
            </Text>
          </Card>
        ) : (
          <>
            <Field
              label="Video links *"
              value={f.sources}
              onChangeText={(v) => set('sources', v)}
              multiline
              placeholder={'1080p | https://…/movie-1080.mp4\n720p | https://…/movie-720.mp4'}
              hint="One link per line as  quality | https link. Use .mp4 or .m3u8 (HLS). A bare link counts as “Auto”. Only https links work."
            />
            <UploadButton
              kind="video"
              label="Choose video or audio from phone"
              onDone={(u) => set('sources', (f.sources.trim() ? f.sources.trim() + '\n' : '') + u)}
            />
            <Field
              label="Subtitles"
              value={f.subs}
              onChangeText={(v) => set('subs', v)}
              multiline
              placeholder={'en | English | https://…/movie.en.vtt'}
              hint="One per line as  language | label | https link to a .vtt file."
            />
            <UploadButton
              kind="subtitle"
              label="Choose .vtt subtitle from phone"
              onDone={(u) => set('subs', (f.subs.trim() ? f.subs.trim() + '\n' : '') + 'en | English | ' + u)}
            />
          </>
        )}

        <Card>
          <Toggle label="Published" hint="Off = draft, visible only to admins." value={f.published} onValueChange={(v) => set('published', v)} />
          <Toggle label="Featured on Home banner" value={f.featured} onValueChange={(v) => set('featured', v)} />
          <Toggle
            label="Allow viewers to download"
            hint="Only turn on if you own or are licensed to distribute this file. Needs a direct video link (MP4/WebM), not a .m3u8 stream. Movies and songs only."
            value={f.allowDownload}
            onValueChange={(v) => set('allowDownload', v)}
          />
        </Card>

        <Pressable onPress={() => setRights(!rights)} style={styles.rights} accessibilityRole="checkbox" accessibilityState={{ checked: rights }}>
          <Ionicons name={rights ? 'checkbox' : 'square-outline'} size={24} color={rights ? colors.accent : colors.muted} />
          <Text style={[text.body, { flex: 1, color: colors.muted }]}>
            I own this content or have permission to stream and distribute it, including the video links and subtitles.
          </Text>
        </Pressable>

        {errors.length ? (
          <View style={styles.errors}>
            {errors.map((e) => (
              <Text key={e} style={{ color: colors.danger, lineHeight: 20 }}>• {e}</Text>
            ))}
          </View>
        ) : null}

        <Button label={id ? 'Save changes' : isSeries ? 'Save and add episodes' : 'Save title'} onPress={submit} busy={busy} style={{ marginTop: 8 }} />
        {!session ? <Text style={[text.muted, { marginTop: 8 }]}>You are signed out.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  wrap: { padding: 16, paddingBottom: 80, maxWidth: 720, width: '100%', alignSelf: 'center' },
  inline: { height: 46, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.surface2, color: colors.text, fontSize: 15 },
  hit: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, marginTop: 6 },
  rights: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 16 },
  errors: { backgroundColor: 'rgba(229,115,106,0.12)', borderRadius: radius.md, padding: 14, marginBottom: 12, gap: 4 },
});
