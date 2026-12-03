import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { colors } from '@/theme';

/** Minimal SVG line chart: fits to its width, 3 grid lines, min/max labels. */
export function LineChart({ samples, height = 140, color = colors.heat }: {
  samples: { t: number; v: number }[]; height?: number; color?: string;
}) {
  const [width, setWidth] = useState(0);
  if (samples.length < 2) return <View style={{ height }} />;

  // Loops instead of Math.min(...list): a month can hold tens of thousands of samples.
  let t0 = Infinity, t1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const s of samples) {
    if (s.t < t0) t0 = s.t; if (s.t > t1) t1 = s.t;
    if (s.v < v0) v0 = s.v; if (s.v > v1) v1 = s.v;
  }
  if (v1 - v0 < 1) { v0 -= 0.5; v1 += 0.5; }
  const pad = 6;
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * width;
  const y = (v: number) => pad + (1 - (v - v0) / (v1 - v0)) * (height - pad * 2);
  // Draw at most ~400 points; more adds nothing on a phone screen.
  const step = Math.ceil(samples.length / 400);
  const shown = step > 1 ? samples.filter((_, i) => i % step === 0 || i === samples.length - 1) : samples;
  const d = shown.map((s, i) => `${i ? 'L' : 'M'}${x(s.t).toFixed(1)} ${y(s.v).toFixed(1)}`).join(' ');

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}
      accessible accessibilityLabel={`Temperature from ${v0.toFixed(1)} to ${v1.toFixed(1)} degrees`}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} x1={0} x2={width} y1={height * f} y2={height * f} stroke="#262A30" strokeWidth={1} />
          ))}
          <Path d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
      ) : null}
      <Text style={{ position: 'absolute', right: 0, top: 0, color: colors.secondary, fontSize: 11 }}>{v1.toFixed(1)}°</Text>
      <Text style={{ position: 'absolute', right: 0, bottom: 0, color: colors.secondary, fontSize: 11 }}>{v0.toFixed(1)}°</Text>
    </View>
  );
}
