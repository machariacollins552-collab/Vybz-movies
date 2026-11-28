import React, { useEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, Empty, text } from '@/components/ui';
import { fetchHistory, fetchLibraryIds, updateProfile } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, radius, serif } from '@/lib/theme';

export default function Profile() {
  const router = useRouter();
  const { session, profile, isAdmin, signOut, refreshProfile } = useAuth();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => setName(profile?.display_name ?? ''), [profile?.display_name]);

  const uid = session?.user.id;
  const watchlist = useQuery({ queryKey: ['lib-ids', 'watchlist', uid], queryFn: () => fetchLibraryIds('watchlist'), enabled: !!uid });
  const favs = useQuery({ queryKey: ['lib-ids', 'favorites', uid], queryFn: () => fetchLibraryIds('favorites'), enabled: !!uid });
  const history = useQuery({ queryKey: ['history', uid], queryFn: fetchHistory, enabled: !!uid });

  if (!session) {
    return (
      <Empty
        icon="person-circle-outline"
        title="Welcome to VYBE"
        body="Create a free account to sync your watchlist, favourites and progress across your phone, TV and laptop."
        action={<Button label="Sign in or create account" onPress={() => router.push('/auth')} />}
      />
    );
  }

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setMsg('Please enter a display name.');
    setSaving(true);
    setMsg(null);
    try {
      await updateProfile(session.user.id, { display_name: trimmed });
      await refreshProfile();
      setMsg('Saved.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const confirmSignOut = () => {
    if (Platform.OS === 'web') return void signOut();
    Alert.alert('Sign out?', 'You can sign back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  };

  const initial = (profile?.display_name ?? session.user.email ?? '?').charAt(0).toUpperCase();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.wrap}>
        <Text style={text.h2}>My Space</Text>
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{profile?.display_name ?? 'Viewer'}</Text>
            <Text style={text.muted} numberOfLines={1}>{session.user.email}</Text>
            {isAdmin ? <Text style={styles.badge}>ADMIN</Text> : null}
          </View>
        </View>

        <View style={styles.stats}>
          <Stat n={watchlist.data?.length ?? 0} label="Watchlist" />
          <Stat n={favs.data?.length ?? 0} label="Favourites" />
          <Stat n={history.data?.filter((h) => h.completed).length ?? 0} label="Watched" />
        </View>

        <Text style={[text.label, { marginTop: 28, marginBottom: 8 }]}>Display name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={styles.input}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          maxLength={40}
          accessibilityLabel="Display name"
        />
        {msg ? <Text style={[text.muted, { marginTop: 8 }]}>{msg}</Text> : null}
        <Button label="Save name" variant="ghost" onPress={save} busy={saving} style={{ marginTop: 12, alignSelf: 'flex-start' }} />

        {isAdmin ? (
          <Button label="Add movies, series & songs" icon="add-circle" onPress={() => router.push('/(tabs)/studio')} style={{ marginTop: 28 }} />
        ) : null}
        <Button label="Downloads" variant="ghost" icon="download-outline" onPress={() => router.push('/downloads')} style={{ marginTop: 16 }} />
        <Button label="Watch history" variant="ghost" icon="time-outline" onPress={() => router.push('/history')} style={{ marginTop: 16 }} />
        <Button label="Settings" variant="ghost" icon="settings-outline" onPress={() => router.push('/settings')} style={{ marginTop: 16 }} />
        <Button label="Sign out" variant="danger" icon="log-out-outline" onPress={confirmSignOut} style={{ marginTop: 16 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={text.muted}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, paddingBottom: 60, maxWidth: 640, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 20 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.accentText, fontSize: 28, fontWeight: '700', fontFamily: serif },
  name: { color: colors.text, fontFamily: serif, fontSize: 22 },
  badge: { color: colors.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 4 },
  stats: { flexDirection: 'row', marginTop: 24, paddingVertical: 16, borderRadius: radius.md, backgroundColor: colors.surface },
  statN: { color: colors.text, fontFamily: serif, fontSize: 24 },
  input: { height: 50, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.surface, color: colors.text, fontSize: 16, borderWidth: 1, borderColor: colors.border },
});
