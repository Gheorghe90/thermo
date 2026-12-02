import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useApp } from '@/store/app';
import { colors } from '@/theme';
import { Card, PrimaryButton, s } from '@/components/ui';

function Bars({ signal }: { signal: number }) {
  const n = signal > 75 ? 4 : signal > 50 ? 3 : signal > 30 ? 2 : 1;
  const tint = n <= 1 ? colors.warn : colors.ok;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 16 }} accessible accessibilityLabel={`Signal ${signal}%`}>
      {[1, 2, 3, 4].map((b) => (
        <View key={b} style={{ width: 4, height: b * 4, borderRadius: 1, backgroundColor: b <= n ? tint : '#3A3E46' }} />
      ))}
    </View>
  );
}

export default function Devices() {
  const { units, forceSync } = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Card style={{ paddingVertical: 4 }}>
        {units.length === 0 ? (
          <Text style={[s.muted, { paddingVertical: 12 }]}>This controller doesn't report separate units.</Text>
        ) : units.map((u, i) => (
          <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64,
            borderBottomWidth: i < units.length - 1 ? 0.5 : 0, borderBottomColor: colors.border }}>
            <View style={{ minWidth: 34, height: 26, paddingHorizontal: 6, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
              backgroundColor: u.role === 'M' ? colors.cardHeat : '#23262C' }}>
              <Text style={{ color: u.role === 'M' ? colors.heat : '#C7CAD3', fontSize: 12, fontWeight: '700' }}>{u.role}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.body, { fontWeight: '600' }]}>{u.name}</Text>
              {u.version ? <Text style={[s.muted, { fontSize: 12 }]}>Software {u.version}</Text> : null}
            </View>
            {u.signal != null ? <Bars signal={u.signal} /> : null}
          </View>
        ))}
      </Card>

      <PrimaryButton title="Refresh from controller" busy={busy}
        onPress={async () => { setBusy(true); setMsg(await forceSync()); setBusy(false); }} />
      <Text style={[s.muted, { textAlign: 'center', fontSize: 12 }]}>
        {msg ?? 'Asks the controller to send fresh data. Allowed once every 15 minutes.'}
      </Text>
    </ScrollView>
  );
}
