import React, { useEffect, useRef, useState } from 'react';
import { Animated, FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Button, IconButton, text } from './ui';
import { colors, serif } from '@/lib/theme';
import { useLibrary } from '@/lib/library';
import { fmtRuntime, useLayout, year } from '@/lib/util';
import type { Title } from '@/lib/types';

function Slide({ item, width, height }: { item: Title; width: number; height: number }) {
  const router = useRouter();
  const watchlist = useLibrary('watchlist');
  const inList = watchlist.has(item.id);
  const meta = [item.kind === 'series' ? 'Series' : item.kind === 'song' ? 'Song' : 'Movie', year(item.release_date), fmtRuntime(item.runtime_minutes), item.genres[0]?.name]
    .filter(Boolean)
    .join('  ·  ');
  return (
    <View style={{ width, height }}>
      <Image
        source={{ uri: item.backdrop_url ?? item.poster_url ?? undefined }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={400}
      />
      <LinearGradient colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0.6)', colors.bg]} style={StyleSheet.absoluteFill} />
      <View style={styles.copy}>
        <Text style={styles.kicker}>{meta}</Text>
        <Text numberOfLines={2} style={[text.h1, { fontSize: width > 700 ? 48 : 34, lineHeight: width > 700 ? 54 : 40 }]}>
          {item.title}
        </Text>
        {item.overview ? (
          <Text numberOfLines={2} style={[text.body, { color: colors.muted, maxWidth: 560 }]}>
            {item.overview}
          </Text>
        ) : null}
        <View style={styles.actions}>
          <Button variant="light" label="Play" icon="play" onPress={() => router.push(item.kind === 'series' ? `/title/${item.id}` : `/player/${item.id}`)} />
          <IconButton
            icon={inList ? 'checkmark' : 'add'}
            label={inList ? 'Remove from My List' : 'Add to My List'}
            active={inList}
            onPress={() => watchlist.toggle(item.id)}
          />
          <IconButton icon="information-circle-outline" label="More info" onPress={() => router.push(`/title/${item.id}`)} />
        </View>
      </View>
    </View>
  );
}

export function Hero({ items }: { items: Title[] }) {
  const { content, height } = useLayout();
  const slideH = Math.min(Math.round(height * 0.62), 560);
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList<Title>>(null);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, [index, fade]);

  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => {
      const next = (index + 1) % items.length;
      list.current?.scrollToOffset({ offset: next * content, animated: true });
      setIndex(next);
    }, 7000);
    return () => clearInterval(t);
  }, [index, items.length, content]);

  if (!items.length) return null;
  return (
    <View>
      <Animated.View style={{ opacity: fade }}>
        <FlatList
          ref={list}
          horizontal
          pagingEnabled
          data={items}
          keyExtractor={(t) => t.id}
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: content, offset: content * i, index: i })}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / content))}
          renderItem={({ item }) => <Slide item={item} width={content} height={slideH} />}
        />
      </Animated.View>
      {items.length > 1 ? (
        <View style={styles.dots}>
          {items.map((t, i) => (
            <View key={t.id} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  copy: { position: 'absolute', left: 16, right: 16, bottom: 28, gap: 10 },
  kicker: { color: colors.text, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  dots: { position: 'absolute', bottom: 8, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)' },
  dotOn: { width: 18, backgroundColor: colors.text },
});
