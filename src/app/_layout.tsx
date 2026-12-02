import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '@/store/app';
import { colors } from '@/theme';

export default function RootLayout() {
  const bootstrap = useApp((st) => st.bootstrap);
  useEffect(() => { void bootstrap(); }, [bootstrap]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.heat,
          headerTitleStyle: { color: colors.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="zone/[id]" options={{ title: '' }} />
        <Stack.Screen name="edit-room/[id]" options={{ title: 'Edit room' }} />
        <Stack.Screen name="rooms" options={{ title: 'Rooms' }} />
        <Stack.Screen name="alerts" options={{ title: 'Alerts' }} />
        <Stack.Screen name="devices" options={{ title: 'System devices' }} />
        <Stack.Screen name="mode/[id]" options={{ presentation: 'modal', title: 'How should it heat?' }} />
        <Stack.Screen name="controllers" options={{ presentation: 'modal', title: 'Your controllers' }} />
        <Stack.Screen name="add-controller" options={{ presentation: 'modal', title: 'Add controller' }} />
      </Stack>
    </>
  );
}
