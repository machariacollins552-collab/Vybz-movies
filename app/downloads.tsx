import React, { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, Focusable, IconButton, text } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { fmtBytes, removeDownload, useDownloads, type DownloadItem } from '@/lib/downloads';
import { colors, radius } from '@/lib/theme';

function OfflinePlayer({ item, onClose }: { item: DownloadItem; onClose: () => void }) {
  const player = useVideoPlayer({ uri: item.uri }, (p) => p.play());
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Close player" onPress={onClose} />
        <Text style={[text.h2, { flex: 1 }]} numberOfLines={1}>{item.title}</Text>
      </View>
      <VideoView player={player} style={{ flex: 1 }} nativeControls contentFit="contain" />
    </SafeAreaView>
  );
}

export default function Downloads() {
  const router = useRouter();
  const items = useDownloads();
  const [playing, setPlaying] = useState<DownloadItem | null>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (playing) return <OfflinePlayer item={playing} onClose={() => setPlaying(null)} />;

  const remove = async (d: DownloadItem) => {
    if (await confirmAction('Delete download?', `Remove "${d.title}" from this device?`, 'Delete')) await removeDownload(d.titleId);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={back} />
        <Text style={[text.h2, { flex: 1 }]}>Downloads</Text>
      </View>
      {!items.length ? (
        <Empty icon="download-outline" title="No downloads yet" body="Titles that allow downloading show a Download button. They play here without internet." />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(d) => d.titleId}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          renderItem={({ item: d }) => (
            <Focusable accessibilityLabel={`Play ${d.title}`} style={styles.row} onPress={() => setPlaying(d)}>
              <Image source={{ uri: d.poster ?? undefined }} style={styles.thumb} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{d.title}</Text>
                <Text style={text.muted}>{fmtBytes(d.bytes)} · plays offline</Text>
              </View>
              <IconButton icon="trash-outline" label={`Delete ${d.title}`} onPress={() => remove(d)} />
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
