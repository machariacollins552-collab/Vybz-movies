import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '@/lib/theme';
import { text } from './ui';

/** Password input with a show/hide (eye) button. */
export function PasswordField({
  label,
  hint,
  ...props
}: { label: string; hint?: string } & Omit<React.ComponentProps<typeof TextInput>, 'secureTextEntry'>) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={[text.label, { marginBottom: 6 }]}>{label}</Text>
      <View style={styles.box}>
        <TextInput
          {...props}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          hitSlop={10}
          style={styles.eye}
        >
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.muted} />
        </Pressable>
      </View>
      {hint ? <Text style={[text.muted, { marginTop: 4 }]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: { flex: 1, height: '100%', paddingHorizontal: 16, color: colors.text, fontSize: 16 },
  eye: { paddingHorizontal: 14, height: '100%', justifyContent: 'center' },
});
