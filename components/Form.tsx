import React from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, radius } from '@/lib/theme';
import { text } from './ui';

export function Field({
  label,
  hint,
  multiline,
  ...props
}: { label: string; hint?: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[text.label, { marginBottom: 6 }]}>{label}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        autoCapitalize={props.autoCapitalize ?? 'none'}
        autoCorrect={false}
        style={[styles.input, multiline && { height: 110, paddingTop: 12, textAlignVertical: 'top' }]}
      />
      {hint ? <Text style={[text.muted, { marginTop: 4, lineHeight: 18 }]}>{hint}</Text> : null}
    </View>
  );
}

export function Toggle({ label, hint, value, onValueChange }: { label: string; hint?: string; value: boolean; onValueChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>{label}</Text>
        {hint ? <Text style={[text.muted, { marginTop: 2 }]}>{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={label}
        trackColor={{ false: colors.surface2, true: colors.accent }}
        thumbColor={colors.text}
      />
    </View>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

const styles = StyleSheet.create({
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.border },
});
