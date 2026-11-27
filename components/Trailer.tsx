import React from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';

export function TrailerModal({ videoId, onClose }: { videoId: string | null; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width, 900);
  return (
    <Modal visible={!!videoId} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={styles.backdrop}>
        <Pressable onPress={onClose} accessibilityLabel="Close trailer" style={styles.close}>
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
        {videoId ? <YoutubePlayer height={Math.round((w * 9) / 16)} width={w} videoId={videoId} play /> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', top: 40, right: 20, zIndex: 5, padding: 10, backgroundColor: colors.surface2, borderRadius: 24 },
});
