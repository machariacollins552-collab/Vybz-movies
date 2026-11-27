import React from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';

// Web build: react-native-webview is native-only, so use a plain iframe.
export function TrailerModal({ videoId, onClose }: { videoId: string | null; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width - 24, 900);
  return (
    <Modal visible={!!videoId} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable onPress={onClose} accessibilityLabel="Close trailer" style={styles.close}>
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
        {videoId
          ? React.createElement('iframe', {
              src: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`,
              width: w,
              height: Math.round((w * 9) / 16),
              style: { border: 0, borderRadius: 12 },
              allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
              allowFullScreen: true,
              title: 'Trailer',
            })
          : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', top: 24, right: 20, zIndex: 5, padding: 10, backgroundColor: colors.surface2, borderRadius: 24 },
});
