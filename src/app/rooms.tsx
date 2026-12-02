import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '@/store/app';
import { roomIcon } from '@/api/types';
import { colors } from '@/theme';
import { Card, Icon, s } from '@/components/ui';

export default function Rooms() {
  const { zones, moveRoom } = useApp();

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Card style={{ paddingVertical: 4 }}>
        {zones.map((z, i) => (
          <View key={z.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 8,
            borderBottomWidth: i < zones.length - 1 ? 0.5 : 0, borderBottomColor: colors.border }}>
            <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
              accessibilityRole="button" accessibilityHint="Rename or change icon"
              onPress={() => router.push({ pathname: '/edit-room/[id]', params: { id: String(z.id) } })}>
              <Icon name={roomIcon(z.icon)} size={20} color={colors.secondary} />
              <Text style={s.body}>{z.name}</Text>
            </Pressable>
            <Pressable accessibilityLabel={`Move ${z.name} up`} disabled={i === 0} onPress={() => void moveRoom(z.id, -1)}
              style={{ padding: 10, opacity: i === 0 ? 0.3 : 1 }}>
              <Icon name="arrow-up" size={20} />
            </Pressable>
            <Pressable accessibilityLabel={`Move ${z.name} down`} disabled={i === zones.length - 1}
              onPress={() => void moveRoom(z.id, 1)} style={{ padding: 10, opacity: i === zones.length - 1 ? 0.3 : 1 }}>
              <Icon name="arrow-down" size={20} />
            </Pressable>
          </View>
        ))}
      </Card>
      <Text style={s.muted}>The order is saved on this phone. Tap a room to rename it or change its icon.</Text>
    </ScrollView>
  );
}
