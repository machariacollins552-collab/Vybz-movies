import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Button, text } from '@/components/ui';
import { PasswordField } from '@/components/PasswordField';
import { useAuth } from '@/lib/auth';
import { colors, radius, serif } from '@/lib/theme';

type Mode = 'signin' | 'signup' | 'reset';

export default function Auth() {
  const router = useRouter();
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const valid = emailOk && (mode === 'reset' || password.length >= 8) && (mode !== 'signup' || name.trim().length > 0);

  const submit = async () => {
    setError(null);
    setInfo(null);
    if (!valid) {
      setError(
        !emailOk ? 'Enter a valid email address.' : mode === 'signup' && !name.trim() ? 'Enter your name.' : 'Password must be at least 8 characters.'
      );
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signIn(email, password);
        router.back();
      } else if (mode === 'signup') {
        const { needsConfirmation } = await signUp(email, password, name);
        if (needsConfirmation) {
          setInfo('Account created. Check your email to confirm it, then sign in.');
          setMode('signin');
        } else router.back();
      } else {
        await resetPassword(email);
        setInfo('If that email has an account, a reset link is on its way.');
        setMode('signin');
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'signin' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Reset password';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} accessibilityLabel="Close" style={styles.close}>
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
          <Text style={styles.brand}>VYBE</Text>
          <Text style={[text.h1, { fontSize: 30 }]}>{title}</Text>
          <Text style={[text.muted, { marginTop: 6, marginBottom: 24 }]}>
            {mode === 'signup' ? 'Sync your watchlist, favourites and progress on every device.' : 'Sign in to pick up where you left off.'}
          </Text>

          {mode === 'signup' ? (
            <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />
          ) : null}
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" autoCapitalize="none" />
          {mode !== 'reset' ? (
            <PasswordField label="Password" value={password} onChangeText={setPassword} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} hint={mode === 'signup' ? 'At least 8 characters' : undefined} />
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {info ? <Text style={styles.info}>{info}</Text> : null}

          <Button
            label={mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
            onPress={submit}
            busy={busy}
            style={{ marginTop: 20 }}
          />

          <View style={styles.links}>
            {mode !== 'signin' ? <Link label="Back to sign in" onPress={() => setMode('signin')} /> : null}
            {mode === 'signin' ? <Link label="Create an account" onPress={() => setMode('signup')} /> : null}
            {mode === 'signin' ? <Link label="Forgot password?" onPress={() => setMode('reset')} /> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8}>
      <Text style={{ color: colors.accent, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

function Field({ label, hint, ...props }: { label: string; hint?: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={[text.label, { marginBottom: 6 }]}>{label}</Text>
      <TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.muted} style={styles.input} />
      {hint ? <Text style={[text.muted, { marginTop: 4 }]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 24, paddingTop: 64, maxWidth: 480, width: '100%', alignSelf: 'center' },
  close: { position: 'absolute', top: 16, right: 16, padding: 8, zIndex: 2 },
  brand: { color: colors.accent, fontFamily: serif, fontSize: 18, letterSpacing: 6, marginBottom: 20 },
  input: { height: 52, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.surface, color: colors.text, fontSize: 16, borderWidth: 1, borderColor: colors.border },
  error: { color: colors.danger, marginTop: 4, fontSize: 14, lineHeight: 20 },
  info: { color: colors.success, marginTop: 4, fontSize: 14, lineHeight: 20 },
  links: { marginTop: 24, gap: 16, alignItems: 'center' },
});
