import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Chip, Empty, ErrorState, IconButton, Loading, text } from '@/components/ui';
import { deleteTitle, fetchAdminStats, fetchTitles, fetchUsers, setPublished, setUserRole } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { confirmAction } from '@/lib/confirm';
import { colors, radius, serif } from '@/lib/theme';
import { KIND_LABEL, type Kind, type Profile, type Title } from '@/lib/types';
import { year } from '@/lib/util';

type Tab = 'titles' | 'users';

const ADD_OPTIONS: { kind: Kind; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { kind: 'movie', label: 'Add movie', icon: 'film-outline' },
  { kind: 'series', label: 'Add series', icon: 'tv-outline' },
  { kind: 'song', label: 'Add song', icon: 'musical-notes-outline' },
];

export default function AdminDashboard() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [addOpen, setAddOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(params.tab === 'users' ? 'users' : 'titles');
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: fetchAdminStats });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text style={[text.h2, { flex: 1 }]}>Admin</Text>
      </View>

      <View style={styles.stats}>
        <Stat n={stats.data?.movies} label="Movies" />
        <Stat n={stats.data?.series} label="Series" />
        <Stat n={stats.data?.songs} label="Songs" />
        <Stat n={stats.data?.drafts} label="Drafts" />
        <Stat n={stats.data?.users} label="Users" />
      </View>

      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 }}>
        <Chip label="Content" active={tab === 'titles'} onPress={() => setTab('titles')} />
        <Chip label="Users" active={tab === 'users'} onPress={() => setTab('users')} />
      </View>

      {tab === 'titles' ? <TitlesTab /> : <UsersTab />}

      {addOpen ? <Pressable style={styles.scrim} onPress={() => setAddOpen(false)} accessibilityLabel="Close menu" /> : null}
      <View style={styles.fabWrap} pointerEvents="box-none">
        {addOpen
          ? ADD_OPTIONS.map((o) => (
              <Pressable
                key={o.kind}
                accessibilityRole="button"
                accessibilityLabel={o.label}
                style={styles.fabItem}
                onPress={() => {
                  setAddOpen(false);
                  router.push(`/admin/title-form?kind=${o.kind}`);
                }}
              >
                <Text style={styles.fabItemText}>{o.label}</Text>
                <Ionicons name={o.icon} size={20} color={colors.text} />
              </Pressable>
            ))
          : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addOpen ? 'Close add menu' : 'Add movie, series or song'}
          style={styles.fab}
          onPress={() => setAddOpen((v) => !v)}
        >
          <Ionicons name={addOpen ? 'close' : 'add'} size={32} color="#fff" />
        </Pressable>
      </View>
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

function TitlesTab() {
  const router = useRouter();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind | undefined>();
  const list = useQuery({
    queryKey: ['titles', 'admin', q, kind],
    queryFn: () => fetchTitles({ q, kind, limit: 100 }),
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['titles'] });
    qc.invalidateQueries({ queryKey: ['admin'] });
    qc.invalidateQueries({ queryKey: ['genre-rows'] });
  };
  const toggle = useMutation({ mutationFn: (t: Title) => setPublished(t.id, !t.is_published), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => deleteTitle(id), onSuccess: refresh });
  const [err, setErr] = useState<string | null>(null);

  const onDelete = async (t: Title) => {
    const ok = await confirmAction(`Delete “${t.title}”?`, 'This also removes its episodes, video links and subtitles, and it disappears from everyone’s lists. This can’t be undone.', 'Delete');
    if (ok) remove.mutate(t.id, { onError: (e) => setErr((e as Error).message) });
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, gap: 8 }}>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search content" placeholderTextColor={colors.muted} style={styles.searchInput} accessibilityLabel="Search content" />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {([undefined, 'movie', 'series', 'song'] as (Kind | undefined)[]).map((k) => (
            <Chip key={k ?? 'all'} label={k ? KIND_LABEL[k] : 'All'} active={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
        {err ? <Text style={{ color: colors.danger }}>{err}</Text> : null}
      </View>

      {list.isLoading ? (
        <Loading />
      ) : list.error ? (
        <ErrorState message={(list.error as Error).message} onRetry={() => list.refetch()} />
      ) : !list.data?.length ? (
        <Empty title="No content yet" body="Add your first movie, series or song." action={<Button label="Add title" icon="add" onPress={() => router.push('/admin/title-form')} />} />
      ) : (
        <FlatList
          data={list.data}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 60 }}
          renderItem={({ item: t }) => (
            <View style={styles.row}>
              {t.poster_url ? <Image source={{ uri: t.poster_url }} style={styles.thumb} contentFit="cover" /> : <View style={[styles.thumb, { alignItems: 'center', justifyContent: 'center' }]}><Ionicons name="film" size={20} color={colors.muted} /></View>}
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={styles.rowTitle}>{t.title}</Text>
                <Text style={text.muted}>{[KIND_LABEL[t.kind].replace(/s$/, ''), year(t.release_date)].filter(Boolean).join(' · ')}</Text>
                <Text style={{ color: t.is_published ? colors.success : colors.muted, fontSize: 12, fontWeight: '700' }}>
                  {t.is_published ? 'PUBLISHED' : 'DRAFT'}{t.is_featured ? '  ·  FEATURED' : ''}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {t.kind === 'series' ? <IconButton icon="list" label="Manage episodes" onPress={() => router.push(`/admin/episodes?titleId=${t.id}`)} /> : null}
                <IconButton icon={t.is_published ? 'eye-off-outline' : 'eye-outline'} label={t.is_published ? 'Unpublish' : 'Publish'} onPress={() => toggle.mutate(t)} />
                <IconButton icon="create-outline" label="Edit" onPress={() => router.push(`/admin/title-form?id=${t.id}`)} />
                <IconButton icon="trash-outline" label="Delete" onPress={() => onDelete(t)} />
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

function UsersTab() {
  const qc = useQueryClient();
  const { session } = useAuth();
  const users = useQuery({ queryKey: ['admin', 'users'], queryFn: fetchUsers });
  const [err, setErr] = useState<string | null>(null);
  const change = useMutation({
    mutationFn: ({ id, role }: { id: string; role: 'viewer' | 'admin' }) => setUserRole(id, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
    onError: (e) => setErr((e as Error).message),
  });

  const onToggle = async (u: Profile) => {
    const next = u.role === 'admin' ? 'viewer' : 'admin';
    const ok = await confirmAction(
      next === 'admin' ? 'Make this user an admin?' : 'Remove admin access?',
      `${u.email ?? u.display_name}\n\n${next === 'admin' ? 'Admins can add, edit and delete all content and see all users.' : 'They will become a regular viewer.'}`,
      'Confirm'
    );
    if (ok) {
      setErr(null);
      change.mutate({ id: u.id, role: next });
    }
  };

  if (users.isLoading) return <Loading />;
  if (users.error) return <ErrorState message={(users.error as Error).message} onRetry={() => users.refetch()} />;
  return (
    <FlatList
      data={users.data}
      keyExtractor={(u) => u.id}
      ListHeaderComponent={err ? <Text style={{ color: colors.danger, marginBottom: 8 }}>{err}</Text> : null}
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 60 }}
      renderItem={({ item: u }) => (
        <View style={styles.row}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(u.display_name ?? u.email ?? '?').charAt(0).toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={styles.rowTitle}>{u.display_name ?? 'Unnamed'}</Text>
            <Text numberOfLines={1} style={text.muted}>{u.email}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Joined {new Date(u.created_at).toLocaleDateString()}</Text>
          </View>
          <Text style={{ color: u.role === 'admin' ? colors.accent : colors.muted, fontSize: 12, fontWeight: '800' }}>{u.role.toUpperCase()}</Text>
          {u.id !== session?.user.id ? (
            <Button label={u.role === 'admin' ? 'Demote' : 'Make admin'} variant="ghost" onPress={() => onToggle(u)} style={{ minHeight: 38, paddingHorizontal: 14 }} />
          ) : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  fabWrap: { position: 'absolute', right: 20, bottom: 24, alignItems: 'flex-end', gap: 12 },
  fab: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  fabItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, height: 48, borderRadius: 24, backgroundColor: colors.surface2, elevation: 6 },
  fabItemText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  stats: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  statN: { color: colors.text, fontFamily: serif, fontSize: 22 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, color: colors.text, fontSize: 15, height: 46 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, flexWrap: 'wrap' },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  thumb: { width: 48, height: 72, borderRadius: 8, backgroundColor: colors.surface2 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.accent, fontFamily: serif, fontSize: 18 },
});
