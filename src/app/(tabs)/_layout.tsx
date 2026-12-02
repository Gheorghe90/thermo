import { ActivityIndicator, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useApp } from '@/store/app';
import { colors } from '@/theme';
import { Icon } from '@/components/ui';

export default function TabsLayout() {
  const phase = useApp((st) => st.phase);

  if (phase === 'launching') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.heat} />
      </View>
    );
  }
  if (phase === 'signedOut') return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.heat,
        tabBarInactiveTintColor: colors.secondary,
        tabBarStyle: { backgroundColor: colors.tabBar, borderTopColor: '#23262C' },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color }) => <Icon name="home-outline" color={String(color)} /> }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: ({ color }) => <Icon name="chart-line" color={String(color)} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ color }) => <Icon name="cog-outline" color={String(color)} /> }} />
    </Tabs>
  );
}
