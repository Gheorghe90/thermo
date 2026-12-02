import { useMemo, useRef } from 'react';
import { PanResponder, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { colors, temp } from '@/theme';

export const DIAL_MIN = 5;
export const DIAL_MAX = 35;
const STEP = 0.5;
const SWEEP = 270; // degrees
const START = 135; // 0° = 3 o'clock, clockwise; arc starts bottom-left

interface Props {
  value: number;
  onChange: (v: number) => void;
  size?: number;
  disabled?: boolean;
  status: string;
  subtitle?: string;
}

/** 270° drag dial with haptic ticks. */
export function TempDial({ value, onChange, size = 300, disabled, status, subtitle }: Props) {
  const stroke = 22;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const arc = (SWEEP / 360) * c;
  const fraction = (value - DIAL_MIN) / (DIAL_MAX - DIAL_MIN);

  // Keep latest props for the responder without recreating it.
  const latest = useRef({ value, onChange, disabled });
  latest.current = { value, onChange, disabled };

  const responder = useMemo(() => {
    const update = (x: number, y: number) => {
      const { value: cur, onChange: change, disabled: off } = latest.current;
      if (off) return;
      let deg = (Math.atan2(y - size / 2, x - size / 2) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      let rel = deg - START;
      if (rel < 0) rel += 360;
      if (rel > SWEEP) rel = rel > SWEEP + (360 - SWEEP) / 2 ? 0 : SWEEP; // gap at the bottom snaps to the nearest end
      const raw = DIAL_MIN + (rel / SWEEP) * (DIAL_MAX - DIAL_MIN);
      const stepped = Math.round(raw / STEP) * STEP;
      if (stepped !== cur) {
        void Haptics.selectionAsync();
        change(stepped);
      }
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !latest.current.disabled,
      onMoveShouldSetPanResponder: () => !latest.current.disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => update(e.nativeEvent.locationX, e.nativeEvent.locationY),
      onPanResponderMove: (e) => update(e.nativeEvent.locationX, e.nativeEvent.locationY),
    });
  }, [size]);

  const knobAngle = ((START + fraction * SWEEP) * Math.PI) / 180;
  const kx = size / 2 + r * Math.cos(knobAngle);
  const ky = size / 2 + r * Math.sin(knobAngle);

  const step = (d: number) => {
    const v = Math.min(DIAL_MAX, Math.max(DIAL_MIN, value + d));
    if (v !== value) onChange(v);
  };

  return (
    <View
      style={{ width: size, height: size, opacity: disabled ? 0.4 : 1 }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Target temperature"
      accessibilityValue={{ text: temp(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? STEP : -STEP)}
      {...responder.panHandlers}
    >
      <Svg width={size} height={size} pointerEvents="none">
        <Defs>
          <LinearGradient id="dial" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.dialFrom} />
            <Stop offset="1" stopColor={colors.dialTo} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors.dialTrack} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={`${arc} ${c}`} rotation={START} origin={`${size / 2}, ${size / 2}`} />
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#dial)" strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={`${Math.max(0.01, fraction * arc)} ${c}`} rotation={START}
          origin={`${size / 2}, ${size / 2}`} />
        <Circle cx={kx} cy={ky} r={stroke / 2 - 3} fill="#FFFFFF" />
      </Svg>
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
        <Text style={{ color: colors.heatSoft, fontSize: 13, fontWeight: '600', letterSpacing: 0.8 }}>{status.toUpperCase()}</Text>
        <Text style={{ color: colors.text, fontSize: 72, fontWeight: '600', letterSpacing: -3, fontVariant: ['tabular-nums'] }}>
          {temp(value)}
        </Text>
        {subtitle ? <Text style={{ color: colors.secondary, fontSize: 14 }}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}
