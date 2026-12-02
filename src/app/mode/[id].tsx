import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/store/app';
import { colors, radius, temp } from '@/theme';
import { PrimaryButton, s } from '@/components/ui';

type Choice = 'constant' | 'boost' | 'off';
const HOURS = [1, 2, 4, 8];

export default function ModeSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const zone = useApp((st) => st.zones.find((z) => String(z.id) === id));
  const { setTarget, setZoneOn, boost } = useApp();
  const [choice, setChoice] = useState<Choice>('constant');
  const [hours, setHours] = useState(2);
  const [busy, setBusy] = useState(false);

  if (!zone) return <View style={s.screen} />;
  const t = zone.target ?? 21;

  const options: { key: Choice; title: string; sub: string }[] = [
    { key: 'constant', title: `Keep ${temp(t)}`, sub: 'Holds this temperature until you change it' },
    { key: 'boost', title: `Boost to ${temp(t)} for a while`, sub: 'Then goes back to the schedule' },
    { key: 'off', title: 'Turn zone off', sub: 'Frost protection stays on' },
  ];

  const apply = async () => {
    setBusy(true);
    if (choice === 'constant') {
      if (!zone.isOn) await setZoneOn(zone, true);
      setTarget(zone, t);
    } else if (choice === 'boost') {
      await boost(zone, t, hours * 60);
    } else {
      await setZoneOn(zone, false);
    }
    setBusy(false);
    router.back();
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ padding: 20, gap: 12 }}>
      {options.map((o) => {
        const on = o.key === choice;
        return (
          <Pressable key={o.key} onPress={() => setChoice(o.key)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={{
              minHeight: 64, borderRadius: radius.md, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12,
              backgroundColor: on ? '#2A1C12' : colors.cardRaised, borderWidth: 2, borderColor: on ? colors.heat : colors.cardRaised,
            }}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[s.body, { fontWeight: '600', fontSize: 16 }]}>{o.title}</Text>
              <Text style={s.muted}>{o.sub}</Text>
            </View>
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 7 : 2, borderColor: on ? colors.heat : '#4B515B' }} />
          </Pressable>
        );
      })}

      {choice === 'boost' ? (
        <View style={{ gap: 10, marginTop: 6 }}>
          <Text style={s.muted}>For how long</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {HOURS.map((h) => (
              <Pressable key={h} onPress={() => setHours(h)} accessibilityRole="radio" accessibilityState={{ checked: h === hours }}
                style={{ flex: 1, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: h === hours ? colors.heat : colors.cardRaised }}>
                <Text style={{ color: h === hours ? colors.onHeat : colors.text, fontWeight: '600' }}>{h} h</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <PrimaryButton title="Apply" busy={busy} onPress={() => void apply()} style={{ marginTop: 12 }} />
    </ScrollView>
  );
}
