import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import type { MixSegment, MonthPoint } from './analytics';

/** Revenue and cost bars in the dark forest palette of the reference design. */
export function MonthlyBars({ points }: { points: MonthPoint[] }) {
  const chartHeight = 96;
  const max = Math.max(
    1,
    ...points.flatMap((point) => [point.revenue, point.costs]),
  );
  const peakRevenue = Math.max(0, ...points.map((point) => point.revenue));

  return (
    <View>
      <View style={s.chart}>
        {points.map((point) => {
          const revenueHeight = Math.max(4, (point.revenue / max) * chartHeight);
          const costHeight = Math.max(3, (point.costs / max) * chartHeight);
          const peak = point.revenue > 0 && point.revenue === peakRevenue;
          return (
            <View key={point.key} style={s.barGroup}>
              <View style={s.bars}>
                <View
                  style={[
                    s.bar,
                    { height: revenueHeight, backgroundColor: peak ? COLORS.spring : COLORS.forest },
                  ]}
                />
                <View
                  style={[
                    s.bar,
                    s.costBar,
                    { height: costHeight, backgroundColor: COLORS.softHigh },
                  ]}
                />
              </View>
              <Text style={[s.month, peak && s.monthPeak]}>{point.label}</Text>
            </View>
          );
        })}
      </View>
      <View style={s.legend}>
        <View style={s.legendItem}>
          <View style={[s.legendDot, { backgroundColor: COLORS.spring }]} />
          <Text style={s.legendLabel}>Revenue</Text>
        </View>
        <View style={s.legendItem}>
          <View style={[s.legendDot, { backgroundColor: COLORS.softHigh }]} />
          <Text style={s.legendLabel}>Costs</Text>
        </View>
      </View>
    </View>
  );
}

/** Donut chart with a centre value and a compact legend. */
export function DonutChart({
  segments,
  centerValue,
  centerLabel,
  size = 122,
  strokeWidth = 15,
}: {
  segments: MixSegment[];
  centerValue: string;
  centerLabel: string;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const arcs = segments.map((segment) => ({
    segment,
    length: total > 0 ? (segment.value / total) * circumference : 0,
  }));
  const renderedArcs = arcs.map((arc, index) => ({
    ...arc,
    offset: arcs.slice(0, index).reduce((sum, item) => sum + item.length, 0),
  }));

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={COLORS.surfaceVariant}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          {renderedArcs.map(({ segment, length, offset }) => (
            <Circle
              key={segment.key}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={segment.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${Math.max(0, length - 3)} ${circumference}`}
              strokeDashoffset={-offset}
              fill="none"
            />
          ))}
        </G>
      </Svg>
      <View style={s.donutCenter}>
        <Text style={s.donutValue}>{centerValue}</Text>
        <Text style={s.donutLabel}>{centerLabel}</Text>
      </View>
    </View>
  );
}

/** A thin progress line used inside the small operational cards. */
export function MiniProgress({
  value,
  color = COLORS.primary,
}: {
  value: number;
  color?: string;
}) {
  const pct = `${Math.max(0, Math.min(value, 1)) * 100}%` as const;
  return (
    <View style={s.progressTrack}>
      <View style={[s.progressFill, { width: pct, backgroundColor: color }]} />
    </View>
  );
}

const s = StyleSheet.create({
  chart: {
    height: 124,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  barGroup: { flex: 1, alignItems: 'center', gap: 8 },
  bars: {
    height: 96,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  bar: { width: 15, borderRadius: 7, minHeight: 3 },
  costBar: { width: 8 },
  month: {
    fontFamily: fontFamily.medium,
    fontSize: 10,
    color: COLORS.heroMuted,
  },
  monthPeak: {
    fontFamily: fontFamily.bold,
    color: COLORS.heroText,
  },
  legend: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 10,
    color: COLORS.heroMuted,
  },
  donutCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 24,
    lineHeight: 28,
    color: COLORS.text,
  },
  donutLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceVariant,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 4 },
});
