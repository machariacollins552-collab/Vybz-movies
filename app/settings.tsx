import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Toggle } from '@/components/Form';
import { PasswordField } from '@/components/PasswordField';
import { Button, IconButton, text } from '@/components/ui';
import { clearWatchHistory } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { confirmAction } from '@/lib/confirm';
import { useSettings } from '@/lib/settings';
import { colors } from '@/lib/theme';

type Note = { ok: boolean; text: string } | null;

export default function SettingsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { session, profile, isAdmin, signOut, updatePassword } = useAuth();
  const [settings, update] = useSettings();

  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwNote, setPwNote] = useState<Note>(null);
  const [clearBusy, setClearBusy] = useState(false);
  const [clearNote, setClearNote] = useState<Note>(null);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const changePassword = async () => {
    setPwNote(null);
    if (pw.length < 8) return setPwNote({ ok: false, text: 'Password must be at least 8 characters.' });
    if (pw !== pw2) return setPwNote({ ok: false, text: 'The two passwords do not match.' });
    setPwBusy(true);
    try {
      await updatePassword(pw);
      setPw('');
      setPw2('');
      setPwNote({ ok: true, text: 'Password updated.' });
    } catch (e) {
      setPwNote({ ok: false, text: (e as Error).message });
    } finally {
      setPwBusy(false);
    }
  };

  const clearHistory = async () => {
    if (!session) return;
    const ok = await confirmAction(
      'Clear watch history?',
      'Continue watching and your watched count will reset. Your watchlist and favourites stay.',
      'Clear history'
    );
    if (!ok) return;
    setClearBusy(true);
    setClearNote(null);
    try {
      await clearWatchHistory(session.user.id);
      ['continue', 'history', 'progress'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      setClearNote({ ok: true, text: 'Watch history cleared.' });
    } catch (e) {
      setClearNote({ ok: false, text: (e as Error).message });
    } finally {
      setClearBusy(false);
    }
  };

  const logout = async () => {
    const ok = await confirmAction('Sign out?', 'You can sign back in any time.', 'Sign out');
    if (!ok) return;
    await signOut();
    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={back} />
        <Text style={[text.h2, { flex: 1 }]}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>Account</Text>
        <Card>
          {session ? (
            <>
              <Text style={styles.value}>{profile?.display_name ?? 'Viewer'}</Text>
              <Text style={text.muted}>{session.user.email}</Text>
              {isAdmin ? <Text style={styles.badge}>ADMIN</Text> : null}
            </>
          ) : (
            <>
              <Text style={[text.body, { marginBottom: 12 }]}>Sign in to sync your watchlist, favourites and progress.</Text>
              <Button label="Sign in or create account" onPress={() => router.push('/auth')} />
            </>
          )}
        </Card>

        {session ? (
          <>
            <Text style={styles.section}>Change password</Text>
            <Card>
              <PasswordField label="New password" value={pw} onChangeText={setPw} autoComplete="new-password" hint="At least 8 characters" />
              <PasswordField label="Confirm new password" value={pw2} onChangeText={setPw2} autoComplete="new-password" />
              {pwNote ? <Text style={[styles.note, { color: pwNote.ok ? colors.success : colors.danger }]}>{pwNote.text}</Text> : null}
              <Button label="Update password" onPress={changePassword} busy={pwBusy} style={{ marginTop: 8 }} />
            </Card>
          </>
        ) : null}

        <Text style={styles.section}>Playback</Text>
        <Card>
          <Toggle
            label="Autoplay next episode"
            hint="Start the next episode when one finishes."
            value={settings.autoplayNext}
            onValueChange={(v) => update({ autoplayNext: v })}
          />
          <Toggle
            label="Subtitles on by default"
            hint="Turn on English subtitles (or the first available) when a video has them."
            value={settings.subtitlesByDefault}
            onValueChange={(v) => update({ subtitlesByDefault: v })}
          />
          <Toggle
            label="Data saver"
            hint="Start videos at a lower quality. You can still pick a quality in the player."
            value={settings.dataSaver}
            onValueChange={(v) => update({ dataSaver: v })}
          />
        </Card>

        {session ? (
          <>
            <Text style={styles.section}>Privacy</Text>
            <Card>
              <Text style={[text.body, { marginBottom: 12 }]}>Remove your continue-watching list and viewing history from this account.</Text>
              {clearNote ? <Text style={[styles.note, { color: clearNote.ok ? colors.success : colors.danger }]}>{clearNote.text}</Text> : null}
              <Button label="Clear watch history" variant="danger" icon="trash-outline" onPress={clearHistory} busy={clearBusy} />
            </Card>
          </>
        ) : null}

        <Text style={styles.section}>About</Text>
        <Card>
          <Text style={styles.value}>VYBE</Text>
          <Text style={text.muted}>Version {Constants.expoConfig?.version ?? '1.0.0'}</Text>
          <Text style={[text.muted, { marginTop: 8, lineHeight: 18 }]}>
            VYBE plays links added by the admin. It does not host any video files.
          </Text>
        </Card>

        {session ? <Button label="Sign out" variant="danger" icon="log-out-outline" onPress={logout} style={{ marginTop: 4 }} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  wrap: { padding: 16, paddingBottom: 60, maxWidth: 640, width: '100%', alignSelf: 'center' },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 12, marginBottom: 8 },
  value: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: 2 },
  badge: { color: colors.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 6 },
  note: { fontSize: 14, marginBottom: 8, lineHeight: 20 },
});
