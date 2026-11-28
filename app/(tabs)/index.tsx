import React from 'react';
import { RefreshControl, ScrollView, View, StyleSheet } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Hero } from '@/components/Hero';
import { ContinueRow, Row, TopRow } from '@/components/Row';
import { Chip, Empty, ErrorState, Skeleton } from '@/components/ui';
import { fetchContinueWatching, fetchGenres, fetchTitles } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Text } from 'react-native';
import { colors } from '@/lib/theme';
import { useLayout } from '@/lib/util';

export default function Home() {
  const router = useRouter();
  const qc = useQueryClient();
  const { session, isAdmin } = useAuth();
  const { height } = useLayout();

  const featured = useQuery({ queryKey: ['titles', 'featured'], queryFn: () => fetchTitles({ featured: true, limit: 6 }) });
  const latest = useQuery({ queryKey: ['titles', 'latest'], queryFn: () => fetchTitles({ limit: 20 }) });
  const top = useQuery({ queryKey: ['titles', 'top'], queryFn: () => fetchTitles({ sort: 'rating', limit: 20 }) });
  const movies = useQuery({ queryKey: ['titles', 'movie'], queryFn: () => fetchTitles({ kind: 'movie', limit: 20 }) });
  const series = useQuery({ queryKey: ['titles', 'series'], queryFn: () => fetchTitles({ kind: 'series', limit: 20 }) });
  const songs = useQuery({ queryKey: ['titles', 'song'], queryFn: () => fetchTitles({ kind: 'song', limit: 20 }) });
  const genres = useQuery({ queryKey: ['genres'], queryFn: fetchGenres });
  const cont = useQuery({
    queryKey: ['continue', session?.user.id],
    queryFn: fetchContinueWatching,
    enabled: !!session,
  });

  // Genre rows: only the first few genres that actually have titles
  const topGenres = (genres.data ?? []).slice(0, 6);
  const genreRows = useQuery({
    queryKey: ['genre-rows', topGenres.map((g) => g.id).join(',')],
    queryFn: async () =>
      (await Promise.all(topGenres.map(async (g) => ({ g, items: await fetchTitles({ genreId: g.id, limit: 15 }) })))).filter(
        (r) => r.items.length
      ),
    enabled: topGenres.length > 0,
  });

  const refreshing = latest.isRefetching;
  const onRefresh = () => {
    qc.invalidateQueries();
  };

  if (latest.isLoading) {
    return (
      <SafeAreaView style={styles.fill} edges={['top']}>
        <Skeleton style={{ height: Math.min(height * 0.5, 460), margin: 16 }} />
        <Row heading="Loading" loading />
      </SafeAreaView>
    );
  }
  if (latest.error) return <ErrorState message={(latest.error as Error).message} onRetry={() => latest.refetch()} />;

  const hero = featured.data?.length ? featured.data : (latest.data ?? []).slice(0, 5);
  if (!latest.data?.length) {
    return (
      <Empty
        title="Nothing to watch yet"
        body={
          isAdmin
            ? 'Your catalogue is empty. Open the Studio tab to add your first movie, series or song.'
            : 'No titles have been published yet. Check back soon.'
        }
      />
    );
  }

  return (
    <View style={styles.fill}>
      <SafeAreaView edges={['top']} style={styles.header} pointerEvents="box-none">
        <Text style={styles.brand}>VYBE</Text>
        <View style={styles.pills}>
          <Chip label="Movies" onPress={() => router.push('/explore?kind=movie')} />
          <Chip label="Series" onPress={() => router.push('/explore?kind=series')} />
          <Chip label="Songs" onPress={() => router.push('/explore?kind=song')} />
        </View>
      </SafeAreaView>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      >
        <Hero items={hero} />
        {cont.data?.length ? <ContinueRow items={cont.data} /> : null}
        <Row heading="New on VYBE" items={latest.data} />
        <TopRow heading="Top 10 on VYBE" items={top.data} />
        <Row heading="Movies" items={movies.data} action="See all" onAction={() => router.push('/explore?kind=movie')} />
        <Row heading="Series" items={series.data} action="See all" onAction={() => router.push('/explore?kind=series')} />
        <Row heading="Songs" items={songs.data} action="See all" onAction={() => router.push('/explore?kind=song')} />
        {(genreRows.data ?? []).map(({ g, items }) => (
          <Row key={g.id} heading={g.name} items={items} action="See all" onAction={() => router.push(`/explore?genre=${g.id}`)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  brand: { color: colors.accent, fontSize: 28, fontWeight: '900', letterSpacing: 2 },
  pills: { flexDirection: 'row', gap: 8 },
});
