import React, { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Poster } from '@/components/Poster';
import { Button, Chip, Empty, ErrorState, Loading, text } from '@/components/ui';
import { clearHistory, fetchHistory, fetchLibraryTitles, type LibTable } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import { useLayout } from '@/lib/util';

type Tab = 'watchlist' | 'favorites' | 'history';
const LABEL: Record<Tab, string> = { watchlist: 'Watchlist', favorites: 'Favourites', history: 'History' };

export default function Library() {
  const { session } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('watchlist');
  const { cols, cardW, gutter, gap } = useLayout();

  const titles = useQuery({
    queryKey: ['lib-titles', tab, session?.user.id],
    queryFn: () => fetchLibraryTitles(tab as LibTable),
    enabled: !!session && tab !== 'history',
  });
  const history = useQuery({
    queryKey: ['history', session?.user.id],
    queryFn: fetchHistory,
    enabled: !!session && tab === 'history',
  });
  const clear = useMutation({
    mutationFn: clearHistory,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['history'] });
      qc.invalidateQueries({ queryKey: ['continue'] });
    },
  });

  if (!session) {
    return (
      <Empty
        icon="bookmark-outline"
        title="Your list lives here"
        body="Sign in to save titles to your watchlist, mark favourites and keep your viewing history."
        action={<Button label="Sign in or create account" onPress={() => router.push('/auth')} />}
      />
    );
  }

  const q = tab === 'history' ? history : titles;

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <View style={{ paddingHorizontal: gutter, paddingTop: 12 }}>
        <Text style={[text.h2, { marginBottom: 12 }]}>My List</Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {(Object.keys(LABEL) as Tab[]).map((t) => (
            <Chip key={t} label={LABEL[t]} active={tab === t} onPress={() => setTab(t)} />
          ))}
          {tab === 'history' && history.data?.length ? (
            <View style={{ marginLeft: 'auto' }}>
              <Button label="Clear" variant="danger" onPress={() => clear.mutate()} busy={clear.isPending} style={{ minHeight: 38, paddingHorizontal: 16 }} />
            </View>
          ) : null}
        </View>
      </View>

      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : tab === 'history' ? (
        !history.data?.length ? (
          <Empty icon="time-outline" title="Nothing watched yet" body="Titles you play will show up here." />
        ) : (
          <FlatList
            key={`h${cols}`}
            data={history.data}
            numColumns={cols}
            keyExtractor={(p) => p.id}
            columnWrapperStyle={{ gap }}
            contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 48 }}
            renderItem={({ item }) =>
              item.title ? (
                <Poster
                  title={item.title}
                  width={cardW}
                  progress={item.completed ? 1 : item.duration_seconds ? item.position_seconds / item.duration_seconds : 0}
                  subtitle={item.episode ? `S${item.episode.season_number}:E${item.episode.episode_number}` : item.completed ? 'Watched' : undefined}
                />
              ) : null
            }
          />
        )
      ) : !titles.data?.length ? (
        <Empty
          icon={tab === 'watchlist' ? 'bookmark-outline' : 'heart-outline'}
          title={tab === 'watchlist' ? 'Your watchlist is empty' : 'No favourites yet'}
          body={tab === 'watchlist' ? 'Tap + on any title to save it for later.' : 'Tap the heart on a title you love.'}
        />
      ) : (
        <FlatList
          key={`t${cols}`}
          data={titles.data}
          numColumns={cols}
          keyExtractor={(t) => t.id}
          columnWrapperStyle={{ gap }}
          contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 48 }}
          renderItem={({ item }) => <Poster title={item} width={cardW} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.bg } });
