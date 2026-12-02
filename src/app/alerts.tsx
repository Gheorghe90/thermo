import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useApp } from '@/store/app';
import type { AlarmItem } from '@/api/types';
import { colors, radius } from '@/theme';
import { Icon, type IconName, s } from '@/components/ui';

const look = (kind: string): { icon: IconName; color: string } => {
  const k = kind.toLowerCase();
  if (k.includes('alarm')) return { icon: 'alert', color: '#FF6B5A' };
  if (k.includes('warn')) return { icon: 'alert-circle', color: colors.warn };
  return { icon: 'bell', color: colors.cool };
};

export default function Alerts() {
  const { alarms, loadAlarms, confirmAlarm } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { void loadAlarms(); }, [loadAlarms]);
  const onRefresh = useCallback(async () => { setRefreshing(true); await loadAlarms(); setRefreshing(false); }, [loadAlarms]);

  const ask = (a: AlarmItem) => {
    if (a.confirmed) return;
    Alert.alert(a.title, 'Mark this alert as read?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Mark read', onPress: () => void confirmAlarm(a) },
    ]);
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ padding: 20, gap: 10 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.heat} />}>
      {alarms.length === 0 ? <Text style={s.muted}>No alerts in the last 30 days.</Text> : null}
      {alarms.map((a) => {
        const { icon, color } = look(a.kind);
        return (
          <Pressable key={a.id} onPress={() => ask(a)} accessibilityRole="button"
            accessibilityHint={a.confirmed ? undefined : 'Mark as read'}
            style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, flexDirection: 'row', gap: 12, opacity: a.confirmed ? 0.6 : 1 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#23262C', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={icon} size={20} color={color} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[s.body, { fontWeight: a.confirmed ? '400' : '600' }]}>{a.title}</Text>
              {a.date ? <Text style={[s.muted, { fontSize: 12 }]}>{new Date(a.date).toLocaleString()}</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
