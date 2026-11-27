import React from 'react';
import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Poster } from './Poster';
import { SectionTitle, Skeleton } from './ui';
import { useLayout } from '@/lib/util';
import type { Progress, Title } from '@/lib/types';

export function Row({
  heading,
  items,
  loading,
  action,
  onAction,
}: {
  heading: string;
  items?: Title[];
  loading?: boolean;
  action?: string;
  onAction?: () => void;
}) {
  const { posterW, gutter } = useLayout();
  if (!loading && !items?.length) return null;
  return (
    <View style={{ marginTop: 26 }}>
      <SectionTitle action={action} onAction={onAction}>
        {heading}
      </SectionTitle>
      {loading ? (
        <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: gutter }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} style={{ width: posterW, height: posterW * 1.5 }} />
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          data={items}
          keyExtractor={(t) => t.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: 12, paddingVertical: 6 }}
          renderItem={({ item }) => <Poster title={item} width={posterW} />}
          initialNumToRender={6}
          windowSize={5}
        />
      )}
    </View>
  );
}

export function ContinueRow({ items }: { items: Progress[] }) {
  const { posterW, gutter } = useLayout();
  const router = useRouter();
  if (!items.length) return null;
  return (
    <View style={{ marginTop: 26 }}>
      <SectionTitle>Continue watching</SectionTitle>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(p) => p.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, gap: 12, paddingVertical: 6 }}
        renderItem={({ item }) => (
          <Poster
            title={item.title!}
            width={posterW}
            progress={item.duration_seconds ? item.position_seconds / item.duration_seconds : 0.05}
            subtitle={item.episode ? `S${item.episode.season_number}:E${item.episode.episode_number}` : undefined}
            onPress={() =>
              router.push(item.episode_id ? `/player/${item.title_id}?ep=${item.episode_id}` : `/player/${item.title_id}`)
            }
          />
        )}
      />
    </View>
  );
}
