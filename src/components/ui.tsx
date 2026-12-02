import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius } from '@/theme';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export const Icon = ({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: string }) => (
  <MaterialCommunityIcons name={name} size={size} color={color} />
);

export function PrimaryButton({ title, onPress, busy, disabled, style }: {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [s.primary, { opacity: off ? 0.5 : pressed ? 0.85 : 1 }, style]}
    >
      {busy ? <ActivityIndicator color={colors.onHeat} /> : <Text style={s.primaryText}>{title}</Text>}
    </Pressable>
  );
}

export function SecondaryButton({ title, onPress, color = colors.text, style }: {
  title: string; onPress: () => void; color?: string; style?: ViewStyle;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [s.secondary, { opacity: pressed ? 0.7 : 1 }, style]}>
      <Text style={[s.secondaryText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label?: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 8 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor="#7C828C" style={[s.input, style]} accessibilityLabel={label} {...rest} />
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Row({ title, value, onPress, icon, last }: {
  title: string; value?: string; onPress?: () => void; icon?: IconName; last?: boolean;
}) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress}
      style={({ pressed }) => [s.row, !last && s.rowBorder, { opacity: pressed ? 0.7 : 1 }]}>
      {icon ? <Icon name={icon} size={20} color={colors.secondary} /> : null}
      <Text style={s.rowTitle}>{title}</Text>
      {value ? <Text style={s.rowValue}>{value}</Text> : null}
      {onPress ? <Icon name="chevron-right" size={20} color={colors.secondary} /> : null}
    </Pressable>
  );
}

export const SectionLabel = ({ children }: { children: string }) => <Text style={s.section}>{children}</Text>;

export const s = StyleSheet.create({
  primary: { height: 54, borderRadius: radius.md, backgroundColor: colors.heat, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.onHeat, fontSize: 17, fontWeight: '600' },
  secondary: { minHeight: 50, borderRadius: radius.md, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 16, fontWeight: '500' },
  label: { color: colors.secondary, fontSize: 13, fontWeight: '600' },
  input: {
    height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
    color: colors.text, paddingHorizontal: 16, fontSize: 17,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowTitle: { color: colors.text, fontSize: 15, flex: 1 },
  rowValue: { color: colors.secondary, fontSize: 15 },
  section: { color: colors.secondary, fontSize: 13, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  screen: { flex: 1, backgroundColor: colors.bg },
  h1: { color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.5 },
  h2: { color: colors.text, fontSize: 24, fontWeight: '700' },
  body: { color: colors.text, fontSize: 15 },
  muted: { color: colors.secondary, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14 },
});
