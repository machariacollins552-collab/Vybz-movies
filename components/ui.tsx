import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, serif } from '@/lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Pressable that scales on press and shows a focus ring (for TV remotes / keyboards). */
export function Focusable({
  children,
  style,
  onPress,
  disabled,
  accessibilityLabel,
  ring = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  ring?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const [focused, setFocused] = useState(false);
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 30, bounciness: 6 }).start();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => to(0.96)}
      onPressOut={() => to(focused ? 1.05 : 1)}
      onFocus={() => {
        setFocused(true);
        to(1.05);
      }}
      onBlur={() => {
        setFocused(false);
        to(1);
      }}
    >
      <Animated.View
        style={[
          style,
          { transform: [{ scale }] },
          ring && focused && { borderWidth: 2, borderColor: colors.accent },
          disabled && { opacity: 0.5 },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  busy,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: 'primary' | 'ghost' | 'danger' | 'light';
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const primary = variant === 'primary';
  const fg = primary ? colors.accentText : variant === 'light' ? '#000000' : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Focusable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={label}
      style={[
        styles.btn,
        primary && { backgroundColor: colors.accent },
        variant === 'light' && { backgroundColor: '#FFFFFF' },
        variant === 'ghost' && { backgroundColor: colors.surface2 },
        variant === 'danger' && { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.danger },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
          <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
        </>
      )}
    </Focusable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  active,
  size = 22,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  active?: boolean;
  size?: number;
}) {
  return (
    <Focusable onPress={onPress} accessibilityLabel={label} style={styles.iconBtn}>
      <Ionicons name={icon} size={size} color={active ? colors.accent : colors.text} />
    </Focusable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Focusable onPress={onPress} accessibilityLabel={label} ring={false} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && { color: '#000000', fontWeight: '700' }]}>{label}</Text>
    </Focusable>
  );
}

export function SectionTitle({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {action ? (
        <Pressable onPress={onAction} accessibilityRole="button">
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const o = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 0.7, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [o]);
  return <Animated.View style={[{ backgroundColor: colors.surface2, borderRadius: radius.md, opacity: o }, style]} />;
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center}>
      <Ionicons name="cloud-offline-outline" size={44} color={colors.muted} />
      <Text style={styles.stateTitle}>Something went wrong</Text>
      <Text style={styles.stateBody}>{message}</Text>
      {onRetry ? <Button label="Try again" onPress={onRetry} variant="ghost" style={{ marginTop: 16 }} /> : null}
    </View>
  );
}

export function Empty({ icon = 'film-outline', title, body, action }: { icon?: IconName; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={44} color={colors.muted} />
      <Text style={styles.stateTitle}>{title}</Text>
      {body ? <Text style={styles.stateBody}>{body}</Text> : null}
      {action ? <View style={{ marginTop: 16 }}>{action}</View> : null}
    </View>
  );
}

export const text = StyleSheet.create({
  h1: { color: colors.text, fontFamily: serif, fontSize: 34, lineHeight: 40, fontWeight: '800' } as TextStyle,
  h2: { color: colors.text, fontFamily: serif, fontSize: 22, fontWeight: '700' } as TextStyle,
  body: { color: colors.text, fontSize: 15, lineHeight: 22 } as TextStyle,
  muted: { color: colors.muted, fontSize: 13 } as TextStyle,
  label: { color: colors.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' } as TextStyle,
});

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: radius.pill,
  },
  btnText: { fontSize: 16, fontWeight: '700' },
  iconBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
  },
  chip: {
    paddingHorizontal: 16,
    height: 38,
    borderRadius: radius.pill,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  chipText: { color: colors.text, fontSize: 14 },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 10 },
  sectionTitle: { color: colors.text, fontFamily: serif, fontSize: 20, fontWeight: '700' },
  sectionAction: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  stateTitle: { color: colors.text, fontFamily: serif, fontSize: 20, marginTop: 8, textAlign: 'center' },
  stateBody: { color: colors.muted, fontSize: 14, textAlign: 'center', maxWidth: 420, lineHeight: 20 },
});
