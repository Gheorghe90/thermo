import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/store/app';
import { ROOM_ICONS, iconIndex } from '@/api/types';
import { colors, radius } from '@/theme';
import { Field, Icon, PrimaryButton, s } from '@/components/ui';

export default function EditRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const zone = useApp((st) => st.zones.find((z) => String(z.id) === id));
  const renameZone = useApp((st) => st.renameZone);
  const [name, setName] = useState(zone?.name ?? '');
  const [icon, setIcon] = useState(iconIndex(zone?.icon));
  const [busy, setBusy] = useState(false);

  if (!zone) return <View style={s.screen} />;

  const save = async () => {
    setBusy(true);
    const ok = await renameZone(zone, name.trim(), icon);
    setBusy(false);
    if (ok) router.back();
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ padding: 20, gap: 22 }}>
      <View style={{ gap: 6 }}>
        <Field label="Name" value={name} onChangeText={(t) => setName(t.slice(0, 12))} maxLength={12} />
        <Text style={[s.muted, { fontSize: 12 }]}>{name.length} / 12 characters</Text>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={s.label}>Icon</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {ROOM_ICONS.map((ic) => {
            const on = ic.id === icon;
            return (
              <Pressable key={ic.key} onPress={() => setIcon(ic.id)} accessibilityRole="radio"
                accessibilityState={{ checked: on }} accessibilityLabel={ic.label}
                style={{
                  width: '22.5%', height: 72, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 6,
                  backgroundColor: on ? '#2A1C12' : colors.card, borderWidth: 2, borderColor: on ? colors.heat : colors.card,
                }}>
                <Icon name={ic.icon} size={26} color={on ? colors.heat : '#C7CAD3'} />
                <Text style={{ color: on ? colors.heat : '#C7CAD3', fontSize: 11 }}>{ic.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <PrimaryButton title="Save" busy={busy} disabled={!name.trim()} onPress={() => void save()} />
    </ScrollView>
  );
}
