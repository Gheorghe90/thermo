import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '@/store/app';
import { colors, radius } from '@/theme';
import { Icon, PrimaryButton, s } from '@/components/ui';

const prettyType = (t?: string) => (t ? t.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '');

export default function Controllers() {
  const { modules, selected, select, makeDefault } = useApp();

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ padding: 20, gap: 10 }}>
      {modules.map((m) => {
        const current = m.udid === selected?.udid;
        return (
          <View key={m.udid} style={{
            flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.md, paddingLeft: 16, paddingRight: 4, minHeight: 64,
            backgroundColor: current ? '#2A1C12' : colors.cardRaised, borderWidth: 2, borderColor: current ? colors.heat : colors.cardRaised,
          }}>
            <Pressable style={{ flex: 1, paddingVertical: 10 }} accessibilityRole="button" accessibilityState={{ selected: current }}
              onPress={async () => { await select(m); router.back(); }}>
              <Text style={[s.body, { fontWeight: '600', fontSize: 16 }]}>{m.name}</Text>
              <Text style={s.muted}>{prettyType(m.type)}</Text>
            </Pressable>
            <Pressable onPress={() => void makeDefault(m)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
              accessibilityLabel={m.default ? 'Default controller' : 'Set as default'}>
              <Icon name={m.default ? 'star' : 'star-outline'} color={m.default ? colors.warn : colors.secondary} />
            </Pressable>
          </View>
        );
      })}
      <Text style={[s.muted, { fontSize: 12 }]}>★ The default controller opens when you start the app.</Text>
      <PrimaryButton title="Add controller" onPress={() => router.push('/add-controller')} style={{ marginTop: 8 }} />
    </ScrollView>
  );
}
