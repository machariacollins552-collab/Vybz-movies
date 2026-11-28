import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, ErrorState, Focusable, IconButton, Loading, text } from '@/components/ui';
import { fetchHistory } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, radius } from '@/lib/theme';
import { fmtTime } from '@/lib/util';

export default function History() {
  const router = useRouter();
  const { session } = useAuth();
  const q = useQuery({ queryKey: ['history', session?.user.id], queryFn: fetchHistory, enabled: !!session });
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={back} />
        <Text style={[text.h2, { flex: 1 }]}>Watch history</Text>
      </View>
      {!session ? (
        <Empty icon="time-outline" title="Sign in to see your history" />
      ) : q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : !q.data?.length ? (
        <Empty icon="time-outline" title="Nothing watched yet" body="Titles you play will show up here." />
      ) : (
        <FlatList
          data={q.data.filter((h) => h.title)}
          keyExtractor={(h) => h.id}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          renderItem={({ item: h }) => (
            <Focusable
              accessibilityLabel={h.title!.title}
              style={styles.row}
              onPress={() => router.push(h.episode_id ? `/player/${h.title_id}?ep=${h.episode_id}` : `/player/${h.title_id}`)}
            >
              <Image source={{ uri: h.title!.poster_url ?? undefined }} style={styles.thumb} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{h.title!.title}</Text>
                <Text style={text.muted}>
                  {h.episode ? `S${h.episode.season_number}:E${h.episode.episode_number} · ` : ''}
                  {h.completed ? 'Watched' : `Stopped at ${fmtTime(h.position_seconds)}`} · {new Date(h.updated_at).toLocaleDateString()}
                </Text>
              </View>
            </Focusable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  thumb: { width: 48, height: 72, borderRadius: 6, backgroundColor: colors.surface2 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 2 },
});
