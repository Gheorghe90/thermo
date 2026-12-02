import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '@/store/app';
import type { HistoryRange } from '@/api/types';
import { colors, radius, temp } from '@/theme';
import { LineChart } from '@/components/LineChart';
import { Card, s } from '@/components/ui';

const RANGES: HistoryRange[] = ['day', 'week', 'month'];

export default function History() {
  const { history, loadHistory, selected } = useApp();
  const [range, setRange] = useState<HistoryRange>('day');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    void loadHistory(range).finally(() => setLoading(false));
  }, [range, selected?.udid, loadHistory]);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Text style={s.h1}>History</Text>
        <View style={{ flexDirection: 'row', backgroundColor: colors.card, borderRadius: 14, padding: 4, gap: 4 }}>
          {RANGES.map((r) => (
            <Pressable key={r} onPress={() => setRange(r)} accessibilityRole="tab" accessibilityState={{ selected: r === range }}
              style={{ flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                backgroundColor: r === range ? '#2E3239' : 'transparent' }}>
              <Text style={{ color: r === range ? colors.text : colors.secondary, fontWeight: '600' }}>
                {r[0].toUpperCase() + r.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>

        {!loading && history.length === 0 ? (
          <Text style={s.muted}>No statistics for this period. Some controllers don't record history.</Text>
        ) : null}

        {history.map((series) => {
          const avg = series.samples.reduce((a, b) => a + b.v, 0) / series.samples.length;
          return (
            <Card key={series.id} style={{ gap: 10, borderRadius: radius.lg }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={[s.body, { fontWeight: '600' }]}>{series.name}</Text>
                <Text style={[s.muted, { fontSize: 13 }]}>avg {temp(avg)}</Text>
              </View>
              <LineChart samples={series.samples} />
            </Card>
          );
        })}
        <Text style={[s.muted, { fontSize: 12 }]}>Data comes from eModul's own statistics.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
