import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/store/app';
import { colors, temp } from '@/theme';
import { ZoneCard } from '@/components/ZoneCard';
import { Card, Icon, SectionLabel, s } from '@/components/ui';

const greeting = () => {
  const h = new Date().getHours();
  return h >= 5 && h < 12 ? 'Good morning' : h < 18 && h >= 12 ? 'Good afternoon' : 'Good evening';
};

export default function Home() {
  const { selected, zones, tiles, error, refresh } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  // Poll every 30 s while the app is in the foreground.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => { timer ??= setInterval(() => void refresh(), 30000); };
    const stop = () => { if (timer) clearInterval(timer); timer = undefined; };
    start();
    const sub = AppState.addEventListener('change', (st) => (st === 'active' ? (void refresh(), start()) : stop()));
    return () => { stop(); sub.remove(); };
  }, [refresh]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const rows: (typeof zones)[] = [];
  for (let i = 0; i < zones.length; i += 2) rows.push(zones.slice(i, i + 2));

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 22 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.heat} />}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ gap: 4, flex: 1 }}>
            <Text style={s.muted}>{greeting()}</Text>
            <Pressable onPress={() => router.push('/controllers')} accessibilityRole="button"
              accessibilityHint="Switch controller" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
              <Text style={s.h1} numberOfLines={1}>{selected?.name ?? 'My Home'}</Text>
              <Icon name="chevron-down" color={colors.secondary} />
            </Pressable>
          </View>
          <Pressable onPress={() => router.push('/alerts')} accessibilityRole="button" accessibilityLabel="Alerts"
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
            <Icon name="bell-outline" size={20} />
          </Pressable>
        </View>

        {error ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }} accessibilityRole="alert">
            <Icon name="alert-outline" size={18} color={colors.heatSoft} />
            <Text style={{ color: colors.heatSoft, flex: 1 }}>{error}</Text>
          </View>
        ) : null}

        {zones.length === 0 && !error ? <Text style={s.muted}>Loading rooms…</Text> : null}

        <View style={{ gap: 12 }}>
          {rows.map((row) => (
            <View key={row.map((z) => z.id).join('-')} style={{ flexDirection: 'row', gap: 12 }}>
              {row.map((z) => (
                <ZoneCard key={z.id} zone={z} onPress={() => router.push({ pathname: '/zone/[id]', params: { id: String(z.id) } })} />
              ))}
              {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
            </View>
          ))}
        </View>

        {tiles.length > 0 ? (
          <View style={{ gap: 10 }}>
            <SectionLabel>Devices</SectionLabel>
            <Card style={{ paddingVertical: 4 }}>
              {tiles.map((t, i) => (
                <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 10,
                  borderBottomWidth: i < tiles.length - 1 ? 0.5 : 0, borderBottomColor: colors.border }}>
                  <Text style={[s.body, { flex: 1 }]}>{t.title}</Text>
                  {t.temperature != null ? <Text style={[s.body, { fontWeight: '600' }]}>{temp(t.temperature)}</Text> : null}
                  {t.working != null ? (
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.working ? colors.ok : '#4B515B' }} />
                  ) : null}
                </View>
              ))}
            </Card>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
