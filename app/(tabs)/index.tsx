import React from 'react';
import { RefreshControl, ScrollView, View, StyleSheet } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Hero } from '@/components/Hero';
import { ContinueRow, Row } from '@/components/Row';
import { Empty, ErrorState, Skeleton } from '@/components/ui';
import { fetchContinueWatching, fetchGenres, fetchTitles } from '@/lib/api';
import { useAuth } from '@/lib/auth';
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
            ? 'Your catalogue is empty. Open the admin dashboard from your profile to add the first title.'
            : 'No titles have been published yet. Check back soon.'
        }
      />
    );
  }

  return (
    <View style={styles.fill}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      >
        <Hero items={hero} />
        {cont.data?.length ? <ContinueRow items={cont.data} /> : null}
        <Row heading="New on VYBE" items={latest.data} />
        <Row heading="Top rated" items={top.data} />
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

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.bg } });
