import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Focusable, text } from '@/components/ui';
import { fetchAdminStats, fetchTopWatched } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, radius } from '@/lib/theme';

type Icon = React.ComponentProps<typeof Ionicons>['name'];

const ADD: { kind: string; label: string; body: string; icon: Icon }[] = [
  { kind: 'movie', label: 'Add a movie', body: 'Paste the video link, poster and details', icon: 'film-outline' },
  { kind: 'series', label: 'Add a series', body: 'Create the show, then add its episodes', icon: 'tv-outline' },
  { kind: 'song', label: 'Add a song', body: 'Paste the audio or video link and cover art', icon: 'musical-notes-outline' },
];

/** Admin-only tab: the one place to add and manage everything viewers see. */
export default function Studio() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: fetchAdminStats, enabled: isAdmin });
  const top = useQuery({ queryKey: ['admin', 'top'], queryFn: () => fetchTopWatched(8), enabled: isAdmin });
  if (!isAdmin) return <Redirect href="/" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.wrap}>
        <Text style={text.h1}>Studio</Text>
        <Text style={[text.muted, { marginTop: 4, marginBottom: 20, fontSize: 14 }]}>Add and manage everything viewers see.</Text>

        {ADD.map((a) => (
          <Focusable
            key={a.kind}
            onPress={() => router.push(`/admin/title-form?kind=${a.kind}`)}
            accessibilityLabel={a.label}
            style={styles.addCard}
          >
            <View style={styles.addIcon}>
              <Ionicons name={a.icon} size={26} color={colors.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addTitle}>{a.label}</Text>
              <Text style={text.muted}>{a.body}</Text>
            </View>
            <Ionicons name="add-circle" size={30} color={colors.accent} />
          </Focusable>
        ))}

        <Text style={styles.section}>Manage</Text>
        <Focusable onPress={() => router.push('/admin')} accessibilityLabel="Manage content" style={styles.row}>
          <Ionicons name="albums-outline" size={22} color={colors.text} />
          <Text style={styles.rowText}>Edit, publish or delete titles</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Focusable>
        <Focusable onPress={() => router.push('/admin?tab=users')} accessibilityLabel="Manage users" style={styles.row}>
          <Ionicons name="people-outline" size={22} color={colors.text} />
          <Text style={styles.rowText}>Users and admin roles</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Focusable>

        <Text style={styles.section}>Catalogue</Text>
        <View style={styles.stats}>
          <Stat n={stats.data?.movies} label="Movies" />
          <Stat n={stats.data?.series} label="Series" />
          <Stat n={stats.data?.songs} label="Songs" />
          <Stat n={stats.data?.drafts} label="Drafts" />
          <Stat n={stats.data?.users} label="Users" />
        </View>

        <Text style={styles.section}>Most watched</Text>
        <View style={styles.topBox}>
          {top.data?.length ? (
            top.data.map((t, i) => (
              <Focusable key={t.title_id} onPress={() => router.push(`/admin/title-form?id=${t.title_id}`)} accessibilityLabel={`Edit ${t.title}`} style={styles.topRow}>
                <Text style={styles.topRank}>{i + 1}</Text>
                <Text style={styles.rowText} numberOfLines={1}>{t.title}</Text>
                <Text style={text.muted}>{t.viewers} viewer{t.viewers === 1 ? '' : 's'} · {t.completions} finished</Text>
              </Focusable>
            ))
          ) : (
            <Text style={[text.muted, { padding: 16 }]}>{top.isLoading ? 'Loading…' : 'No views yet. Viewing stats appear once people start watching.'}</Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ n, label }: { n?: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.statN}>{n ?? '–'}</Text>
      <Text style={text.muted}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, paddingBottom: 60, maxWidth: 640, width: '100%', alignSelf: 'center' },
  addCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    marginBottom: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  addTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginBottom: 2 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 20, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, marginBottom: 8, borderRadius: radius.md, backgroundColor: colors.surface },
  rowText: { flex: 1, color: colors.text, fontSize: 15 },
  stats: { flexDirection: 'row', paddingVertical: 16, borderRadius: radius.md, backgroundColor: colors.surface },
  topBox: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  topRank: { color: colors.accent, fontWeight: '900', fontSize: 18, width: 22 },
  statN: { color: colors.text, fontSize: 22, fontWeight: '700' },
});
