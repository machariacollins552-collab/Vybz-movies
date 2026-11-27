import React, { useEffect, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Poster } from '@/components/Poster';
import { Chip, Empty, ErrorState, Skeleton, text } from '@/components/ui';
import { fetchGenres, fetchTitles } from '@/lib/api';
import { colors, radius } from '@/lib/theme';
import { KIND_LABEL, type Kind } from '@/lib/types';
import { useLayout } from '@/lib/util';

const KINDS: (Kind | undefined)[] = [undefined, 'movie', 'series', 'song'];

export default function Explore() {
  const params = useLocalSearchParams<{ kind?: string; genre?: string }>();
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind | undefined>(KINDS.includes(params.kind as Kind) ? (params.kind as Kind) : undefined);
  const [genreId, setGenreId] = useState<string | undefined>(params.genre);
  const { cols, cardW, gutter, gap } = useLayout();

  // follow "See all" links when the tab is already mounted
  useEffect(() => {
    if (params.kind) setKind(params.kind as Kind);
    if (params.genre) setGenreId(params.genre);
  }, [params.kind, params.genre]);

  // debounce typing
  useEffect(() => {
    const t = setTimeout(() => setQ(input), 300);
    return () => clearTimeout(t);
  }, [input]);

  const genres = useQuery({ queryKey: ['genres'], queryFn: fetchGenres });
  const results = useQuery({
    queryKey: ['titles', 'explore', { q, kind, genreId }],
    queryFn: () => fetchTitles({ q, kind, genreId, limit: 60 }),
    placeholderData: (prev) => prev,
  });

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <View style={{ paddingHorizontal: gutter, paddingTop: 12 }}>
        <Text style={[text.h2, { marginBottom: 12 }]}>Explore</Text>
        <View style={styles.search}>
          <Ionicons name="search" size={20} color={colors.muted} />
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Search movies, series and songs"
            placeholderTextColor={colors.muted}
            style={styles.input}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search"
          />
          {input ? <Ionicons name="close-circle" size={20} color={colors.muted} onPress={() => setInput('')} /> : null}
        </View>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, { paddingHorizontal: gutter }]}>
          {KINDS.map((k) => (
            <Chip key={k ?? 'all'} label={k ? KIND_LABEL[k] : 'All'} active={kind === k} onPress={() => setKind(k)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, { paddingHorizontal: gutter }]}>
          <Chip label="Any genre" active={!genreId} onPress={() => setGenreId(undefined)} />
          {(genres.data ?? []).map((g) => (
            <Chip key={g.id} label={g.name} active={genreId === g.id} onPress={() => setGenreId(genreId === g.id ? undefined : g.id)} />
          ))}
        </ScrollView>
      </View>

      {results.error ? (
        <ErrorState message={(results.error as Error).message} onRetry={() => results.refetch()} />
      ) : results.isLoading ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap, padding: gutter }}>
          {Array.from({ length: cols * 2 }).map((_, i) => (
            <Skeleton key={i} style={{ width: cardW, height: cardW * 1.5 }} />
          ))}
        </View>
      ) : !results.data?.length ? (
        <Empty
          icon="search-outline"
          title={q ? `No results for “${q}”` : 'No titles here yet'}
          body={q ? 'Try a different spelling, or clear the filters.' : 'Try another category or genre.'}
        />
      ) : (
        <FlatList
          key={cols}
          data={results.data}
          numColumns={cols}
          keyExtractor={(t) => t.id}
          columnWrapperStyle={{ gap }}
          contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => <Poster title={item} width={cardW} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, color: colors.text, fontSize: 16, height: 50 },
  chips: { gap: 8, paddingTop: 12 },
});
