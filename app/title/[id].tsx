import React, { useMemo, useState } from 'react';
import { FlatList, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DownloadButton } from '@/components/DownloadButton';
import { Row } from '@/components/Row';
import { TrailerModal } from '@/components/Trailer';
import { Button, Chip, ErrorState, Focusable, IconButton, Loading, text } from '@/components/ui';
import { fetchEpisodes, fetchProgress, fetchRelated, fetchTitle } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLibrary } from '@/lib/library';
import { colors, radius, serif } from '@/lib/theme';
import { fmtRuntime, useLayout, year } from '@/lib/util';

export default function TitleDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const { wide, gutter } = useLayout();
  const [trailer, setTrailer] = useState<string | null>(null);
  const [season, setSeason] = useState<number | null>(null);
  const watchlist = useLibrary('watchlist');
  const favorites = useLibrary('favorites');

  const title = useQuery({ queryKey: ['title', id], queryFn: () => fetchTitle(id!), enabled: !!id });
  const episodes = useQuery({
    queryKey: ['episodes', id],
    queryFn: () => fetchEpisodes(id!),
    enabled: title.data?.kind === 'series',
  });
  const related = useQuery({
    queryKey: ['related', id],
    queryFn: () => fetchRelated(title.data!),
    enabled: !!title.data,
  });
  const progress = useQuery({
    queryKey: ['progress', id, session?.user.id],
    queryFn: () => fetchProgress(id!, null),
    enabled: !!session && !!id && title.data?.kind !== 'series',
  });

  const seasons = useMemo(() => [...new Set((episodes.data ?? []).map((e) => e.season_number))], [episodes.data]);
  const activeSeason = season ?? seasons[0] ?? 1;
  const seasonEpisodes = (episodes.data ?? []).filter((e) => e.season_number === activeSeason);

  if (title.isLoading) return <Loading />;
  if (title.error || !title.data) return <ErrorState message={(title.error as Error)?.message ?? 'Title not found'} onRetry={() => title.refetch()} />;

  const t = title.data;
  const inList = watchlist.has(t.id);
  const isFav = favorites.has(t.id);
  const resumable = !!progress.data && !progress.data.completed && progress.data.position_seconds > 15;
  const firstEp = episodes.data?.[0];
  const meta = [year(t.release_date), fmtRuntime(t.runtime_minutes), t.kind === 'series' ? `${seasons.length || 0} season${seasons.length === 1 ? '' : 's'}` : null]
    .filter(Boolean)
    .join('  ·  ');

  const play = () => {
    if (t.kind === 'series') {
      if (firstEp) router.push(`/player/${t.id}?ep=${firstEp.id}`);
    } else router.push(`/player/${t.id}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        <View style={{ height: wide ? 460 : 340 }}>
          <Image source={{ uri: t.backdrop_url ?? t.poster_url ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
          <LinearGradient colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0.6)', colors.bg]} style={StyleSheet.absoluteFill} />
        </View>

        <View style={{ paddingHorizontal: gutter, marginTop: -140, gap: 12, maxWidth: 900 }}>
          <View style={styles.tagRow}>
            {t.genres.map((g) => (
              <Text key={g.id} style={styles.tag}>{g.name}</Text>
            ))}
          </View>
          <Text style={[text.h1, { fontSize: wide ? 48 : 36, lineHeight: wide ? 54 : 42 }]}>{t.title}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {t.rating ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="star" size={14} color={colors.accent} />
                <Text style={{ color: colors.text, fontWeight: '700' }}>{Number(t.rating).toFixed(1)}</Text>
              </View>
            ) : null}
            <Text style={text.muted}>{meta}</Text>
          </View>

          <View style={styles.actions}>
            <Button
              label={t.kind === 'series' ? (firstEp ? 'Play S' + firstEp.season_number + ':E' + firstEp.episode_number : 'No episodes yet') : resumable ? 'Resume' : t.kind === 'song' ? 'Play' : 'Play'}
              icon="play"
              onPress={play}
              disabled={t.kind === 'series' && !firstEp}
            />
            <IconButton icon={inList ? 'checkmark' : 'add'} label={inList ? 'Remove from My List' : 'Add to My List'} active={inList} onPress={() => watchlist.toggle(t.id)} />
            <IconButton icon={isFav ? 'heart' : 'heart-outline'} label={isFav ? 'Remove from favourites' : 'Add to favourites'} active={isFav} onPress={() => favorites.toggle(t.id)} />
            <IconButton
              icon="share-social-outline"
              label="Share"
              onPress={() => {
                const url = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : undefined;
                Share.share({ message: `Watch "${t.title}" on VYBE${url ? ' ' + url : ''}`, url }).catch(() => {});
              }}
            />
            <DownloadButton title={t} />
            {t.trailer_youtube_id ? (
              <Button label="Trailer" icon="logo-youtube" variant="ghost" onPress={() => setTrailer(t.trailer_youtube_id)} />
            ) : null}
          </View>

          {t.overview ? <Text style={[text.body, { color: '#D8D2CB', marginTop: 8 }]}>{t.overview}</Text> : null}
          {t.release_date ? (
            <Text style={text.muted}>
              Released {new Date(t.release_date + 'T00:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
            </Text>
          ) : null}
        </View>

        {t.kind === 'series' ? (
          <View style={{ marginTop: 28 }}>
            <Text style={[styles.heading, { paddingHorizontal: gutter }]}>Episodes</Text>
            {seasons.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter, marginBottom: 12 }}>
                {seasons.map((s) => (
                  <Chip key={s} label={`Season ${s}`} active={s === activeSeason} onPress={() => setSeason(s)} />
                ))}
              </ScrollView>
            ) : null}
            {episodes.isLoading ? <Loading /> : null}
            {!episodes.isLoading && !seasonEpisodes.length ? (
              <Text style={[text.muted, { paddingHorizontal: gutter }]}>Episodes haven't been added yet.</Text>
            ) : null}
            {seasonEpisodes.map((e) => (
              <Focusable key={e.id} onPress={() => router.push(`/player/${t.id}?ep=${e.id}`)} accessibilityLabel={`Play ${e.name}`} style={[styles.episode, { marginHorizontal: gutter }]}>
                <View style={styles.epNum}>
                  <Text style={styles.epNumText}>{e.episode_number}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.epName} numberOfLines={1}>{e.name}</Text>
                  {e.overview ? <Text style={text.muted} numberOfLines={2}>{e.overview}</Text> : null}
                  {e.runtime_minutes ? <Text style={[text.muted, { marginTop: 2 }]}>{fmtRuntime(e.runtime_minutes)}</Text> : null}
                </View>
                <Ionicons name="play-circle" size={32} color={colors.accent} />
              </Focusable>
            ))}
          </View>
        ) : null}

        {t.cast_members.length ? (
          <View style={{ marginTop: 28 }}>
            <Text style={[styles.heading, { paddingHorizontal: gutter }]}>Cast</Text>
            <FlatList
              horizontal
              data={t.cast_members}
              keyExtractor={(c, i) => c.name + i}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: gutter, gap: 14 }}
              renderItem={({ item }) => (
                <View style={styles.cast}>
                  <View style={styles.castAvatar}>
                    <Text style={styles.castInitial}>{item.name.charAt(0)}</Text>
                  </View>
                  <Text style={styles.castName} numberOfLines={2}>{item.name}</Text>
                  {item.role ? <Text style={[text.muted, { textAlign: 'center' }]} numberOfLines={1}>{item.role}</Text> : null}
                </View>
              )}
            />
          </View>
        ) : null}

        <Row heading="More like this" items={related.data} loading={related.isLoading} />
      </ScrollView>

      <SafeAreaView edges={['top']} style={styles.back} pointerEvents="box-none">
        <IconButton icon="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </SafeAreaView>
      <TrailerModal videoId={trailer} onClose={() => setTrailer(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', top: 0, left: 12 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { color: colors.accent, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 8 },
  heading: { color: colors.text, fontFamily: serif, fontSize: 20, fontWeight: '600', marginBottom: 12 },
  episode: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, marginBottom: 10, borderRadius: radius.md, backgroundColor: colors.surface, maxWidth: 900 },
  epNum: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  epNumText: { color: colors.text, fontWeight: '700' },
  epName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  cast: { width: 84, alignItems: 'center', gap: 4 },
  castAvatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  castInitial: { color: colors.accent, fontFamily: serif, fontSize: 24 },
  castName: { color: colors.text, fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
