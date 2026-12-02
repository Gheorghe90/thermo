import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { isCooling, isHeating, type Zone } from '@/api/types';
import { colors, radius, temp } from '@/theme';
import { Icon } from './ui';

export function ZoneCard({ zone, onPress }: { zone: Zone; onPress: () => void }) {
  const heating = isHeating(zone);
  const cooling = isCooling(zone);
  const status = !zone.isOn ? 'Off'
    : zone.windowOpen ? 'Window open'
    : heating ? `Heating to ${temp(zone.target)}`
    : cooling ? `Cooling to ${temp(zone.target)}`
    : `Idle · set ${temp(zone.target)}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${zone.name}, ${temp(zone.current)}, ${status}`}
      style={({ pressed }) => ({ flex: 1, opacity: zone.isOn ? (pressed ? 0.85 : 1) : 0.5 })}
    >
      <LinearGradient
        colors={[heating ? colors.cardHeat : colors.card, colors.card]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.7, y: 0.7 }}
        style={{ borderRadius: radius.xl, padding: 16, minHeight: 150, gap: 14 }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text numberOfLines={1} style={{ color: colors.text, fontSize: 15, fontWeight: '600', flex: 1 }}>{zone.name}</Text>
          <Icon
            name={heating ? 'fire' : cooling ? 'snowflake' : 'circle-outline'}
            size={18}
            color={heating ? colors.heat : cooling ? colors.cool : colors.secondary}
          />
        </View>
        <Text style={{ color: colors.text, fontSize: 42, fontWeight: '600', letterSpacing: -1.5, fontVariant: ['tabular-nums'] }}>
          {temp(zone.current)}
        </Text>
        <Text style={{ color: heating ? colors.heatSoft : colors.secondary, fontSize: 13 }}>{status}</Text>
      </LinearGradient>
    </Pressable>
  );
}
