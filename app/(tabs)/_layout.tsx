import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import { useLayout } from '@/lib/util';

type Icon = React.ComponentProps<typeof Ionicons>['name'];

const icon = (name: Icon, outline: Icon) =>
  function TabIcon({ color, size, focused }: { color: string; size: number; focused: boolean }) {
    return <Ionicons name={focused ? name : outline} size={size} color={color} />;
  };

export default function TabsLayout() {
  const { wide } = useLayout();
  const { isAdmin } = useAuth();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          ...(wide ? { width: 80 } : {}),
        },
        tabBarLabelStyle: { fontSize: 11 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore', tabBarIcon: icon('compass', 'compass-outline') }} />
      <Tabs.Screen name="library" options={{ title: 'My List', tabBarIcon: icon('bookmark', 'bookmark-outline') }} />
      <Tabs.Screen
        name="studio"
        options={{ title: 'Studio', href: isAdmin ? undefined : null, tabBarIcon: icon('add-circle', 'add-circle-outline') }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person', 'person-outline') }} />
    </Tabs>
  );
}
