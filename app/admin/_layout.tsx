import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

/** Client-side gate for a nicer UX. The REAL protection is Row Level Security in the database:
 *  a non-admin cannot write catalogue data even if they reach these screens. */
export default function AdminLayout() {
  const { session, profile, loading } = useAuth();
  if (loading || (session && !profile)) return <Loading />;
  if (!session) return <Redirect href="/auth" />;
  if (profile?.role !== 'admin') return <Redirect href="/" />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
  );
}
