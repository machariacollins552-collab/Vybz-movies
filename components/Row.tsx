import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Poster } from './Poster';
import { SectionTitle, Skeleton } from './ui';
import { colors } from '@/lib/theme';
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

/** Numbered "Top 10" row: big outlined numerals beside each poster. */
export function TopRow({ heading, items }: { heading: string; items?: Title[] }) {
  const { posterW, gutter } = useLayout();
  if (!items?.length) return null;
  const top = items.slice(0, 10);
  return (
    <View style={{ marginTop: 26 }}>
      <SectionTitle>{heading}</SectionTitle>
      <FlatList
        horizontal
        data={top}
        keyExtractor={(t) => t.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, gap: 4, paddingVertical: 6 }}
        renderItem={({ item, index }) => (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
            <Text style={[topStyles.num, { fontSize: posterW * 1.05, lineHeight: posterW * 1.25, width: index === 9 ? posterW * 1.25 : posterW * 0.7 }]}>
              {index + 1}
            </Text>
            <Poster title={item} width={posterW} />
          </View>
        )}
      />
    </View>
  );
}

const topStyles = StyleSheet.create({
  num: { color: colors.bg, fontWeight: '900', textAlign: 'right', letterSpacing: -6, textShadowColor: '#8A8A8A', textShadowRadius: 1, textShadowOffset: { width: 1, height: 0 }, marginRight: -10, zIndex: 1 },
});
