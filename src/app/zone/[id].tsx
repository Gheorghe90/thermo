import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/store/app';
import { isCooling, isHeating } from '@/api/types';
import { colors, temp } from '@/theme';
import { DIAL_MAX, DIAL_MIN, TempDial } from '@/components/TempDial';
import { Card, Icon, Row, s } from '@/components/ui';

export default function ZoneDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const zone = useApp((st) => st.zones.find((z) => String(z.id) === id));
  const setTarget = useApp((st) => st.setTarget);
  const setZoneOn = useApp((st) => st.setZoneOn);

  if (!zone) return <View style={s.screen} />;

  const target = zone.target ?? 20;
  const status = isHeating(zone) ? 'Heating' : isCooling(zone) ? 'Cooling' : 'Holding';
  const subtitle = [zone.current != null ? `Now ${temp(zone.current)}` : null, zone.humidity != null ? `${zone.humidity}% humidity` : null]
    .filter(Boolean).join(' · ');

  const step = (d: number) => {
    const v = Math.min(DIAL_MAX, Math.max(DIAL_MIN, target + d));
    void Haptics.selectionAsync();
    setTarget(zone, v);
  };

  return (
    <>
      <Stack.Screen options={{
        title: zone.name,
        headerRight: () => (
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <Pressable accessibilityLabel="Edit room" hitSlop={8} style={{ padding: 8 }}
              onPress={() => router.push({ pathname: '/edit-room/[id]', params: { id } })}>
              <Icon name="pencil-outline" color={colors.heat} />
            </Pressable>
            <Pressable accessibilityLabel="Heating mode" hitSlop={8} style={{ padding: 8 }}
              onPress={() => router.push({ pathname: '/mode/[id]', params: { id } })}>
              <Icon name="tune-variant" color={colors.heat} />
            </Pressable>
          </View>
        ),
      }} />
      <ScrollView style={s.screen} contentContainerStyle={{ padding: 20, gap: 28, alignItems: 'center' }}>
        <TempDial value={target} onChange={(v) => setTarget(zone, v)} disabled={!zone.isOn} status={status} subtitle={subtitle} />

        <View style={{ flexDirection: 'row', gap: 28 }}>
          <StepButton icon="minus" color={colors.cool} label="Lower temperature" onPress={() => step(-0.5)} disabled={!zone.isOn} />
          <StepButton icon="plus" color={colors.heat} label="Raise temperature" onPress={() => step(0.5)} disabled={!zone.isOn} />
        </View>

        <Card style={{ alignSelf: 'stretch', paddingVertical: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 12 }}>
            <Icon name="power" size={20} color={colors.secondary} />
            <Text style={[s.body, { flex: 1 }]}>Zone enabled</Text>
            <Switch value={zone.isOn} onValueChange={(on) => void setZoneOn(zone, on)}
              trackColor={{ true: colors.ok }} accessibilityLabel="Zone enabled" />
          </View>
          {zone.humidity != null ? <Row title="Humidity" value={`${zone.humidity}%`} icon="water-percent" /> : null}
          {zone.battery != null ? <Row title="Sensor battery" value={`${zone.battery}%`} icon="battery-70" /> : null}
          {zone.windowOpen ? <Row title="Window" value="Open" icon="window-open-variant" /> : null}
          <Row title="Heating mode" onPress={() => router.push({ pathname: '/mode/[id]', params: { id } })} icon="tune-variant" last />
        </Card>
      </ScrollView>
    </>
  );
}

function StepButton({ icon, color, label, onPress, disabled }: {
  icon: 'minus' | 'plus'; color: string; label: string; onPress: () => void; disabled?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 64, height: 64, borderRadius: 32, backgroundColor: colors.card,
        alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}>
      <Icon name={icon} size={28} color={color} />
    </Pressable>
  );
}
