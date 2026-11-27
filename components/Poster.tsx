import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Focusable } from './ui';
import { colors, radius } from '@/lib/theme';
import type { Title } from '@/lib/types';

export function Poster({
  title,
  width,
  progress,
  subtitle,
  onPress,
}: {
  title: Title;
  width: number;
  /** 0..1 — draws a progress bar (Continue Watching) */
  progress?: number;
  subtitle?: string;
  onPress?: () => void;
}) {
  const router = useRouter();
  const square = title.kind === 'song';
  const height = square ? width : Math.round(width * 1.5);
  return (
    <Focusable
      onPress={onPress ?? (() => router.push(`/title/${title.id}`))}
      accessibilityLabel={title.title}
      style={{ width }}
    >
      <View style={[styles.frame, { width, height }]}>
        {title.poster_url ? (
          <Image
            source={{ uri: title.poster_url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={250}
            recyclingKey={title.id}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
            <Ionicons name={square ? 'musical-notes' : 'film'} size={34} color={colors.muted} />
          </View>
        )}
        {title.rating ? (
          <View style={styles.rating}>
            <Ionicons name="star" size={10} color={colors.accent} />
            <Text style={styles.ratingText}>{Number(title.rating).toFixed(1)}</Text>
          </View>
        ) : null}
        {progress != null ? (
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${Math.min(100, Math.max(4, progress * 100))}%` }]} />
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} style={styles.name}>
        {title.title}
      </Text>
      {subtitle ? (
        <Text numberOfLines={1} style={styles.sub}>
          {subtitle}
        </Text>
      ) : null}
    </Focusable>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 },
  rating: {
    position: 'absolute',
    top: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.scrim,
  },
  ratingText: { color: colors.text, fontSize: 11, fontWeight: '700' },
  barTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
  barFill: { height: 4, backgroundColor: colors.accent },
  name: { color: colors.text, fontSize: 13, fontWeight: '600', marginTop: 8 },
  sub: { color: colors.muted, fontSize: 12, marginTop: 1 },
});
