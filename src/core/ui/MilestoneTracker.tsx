import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, fontFamily, radius, spacing } from '@/src/core/theme';

export type MilestoneState = 'done' | 'current' | 'upcoming' | 'failed';

export type MilestoneStep = {
  key?: string;
  label: string;
  detail?: string | null;
  state: MilestoneState;
};

const RAIL_WIDTH = 20;
const DOT_CENTER = 10;

function stateWord(state: MilestoneState): string {
  if (state === 'done') return 'done';
  if (state === 'current') return 'current';
  if (state === 'failed') return 'stopped';
  return 'pending';
}

/** Vertical milestone tracker (soft card, green dots, dates/details). */
export function MilestoneTracker({
  steps,
  style,
}: {
  steps: MilestoneStep[];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[s.tracker, style]}
      accessible
      accessibilityLabel={`Progress: ${steps.map((step) => `${step.label} ${stateWord(step.state)}`).join(', ')}`}
    >
      {steps.map((step, index) => {
        const last = index === steps.length - 1;
        const lineStyle: ViewStyle = last
          ? { top: 0, height: DOT_CENTER }
          : { top: index === 0 ? DOT_CENTER : 0, bottom: 0 };
        const isDone = step.state === 'done';
        const isCurrent = step.state === 'current';
        const isFailed = step.state === 'failed';
        const labelColor = isFailed
          ? COLORS.error
          : step.state === 'upcoming'
            ? COLORS.textMuted
            : COLORS.ink;
        const detailColor = isFailed
          ? COLORS.error
          : step.state === 'upcoming'
            ? COLORS.textMuted
            : COLORS.textSecondary;
        return (
          <View key={step.key ?? step.label} style={s.stepRow}>
            <View style={s.rail}>
              {steps.length > 1 ? <View style={[s.railLine, lineStyle]} /> : null}
              <View style={s.dotSlot}>
                {isDone ? <View style={[s.dot, { backgroundColor: COLORS.forest }]} /> : null}
                {isCurrent ? (
                  <View style={s.halo}>
                    <View style={[s.dot, { backgroundColor: COLORS.forest }]} />
                  </View>
                ) : null}
                {isFailed ? <View style={[s.dot, { backgroundColor: COLORS.error }]} /> : null}
                {step.state === 'upcoming' ? <View style={[s.dot, s.dotUpcoming]} /> : null}
              </View>
            </View>
            <View style={[s.stepBody, last ? null : s.stepBodySpaced]}>
              <Text
                style={[
                  s.label,
                  {
                    color: labelColor,
                    fontFamily:
                      step.state === 'upcoming' ? fontFamily.semiBold : fontFamily.bold,
                  },
                ]}
              >
                {step.label}
              </Text>
              {step.detail ? (
                <Text style={[s.detail, { color: detailColor }]}>{step.detail}</Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Compact segmented progress bar with a one-line caption for list cards. */
export function MilestoneStrip({
  steps,
  caption,
  style,
}: {
  steps: MilestoneStep[];
  caption?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const doneCount = steps.filter((step) => step.state === 'done').length;
  const active =
    steps.find((step) => step.state === 'failed') ??
    steps.find((step) => step.state === 'current') ??
    [...steps].reverse().find((step) => step.state === 'done');
  const fallback = active ? `${active.label} · ${doneCount}/${steps.length}` : '';
  const text = caption ?? fallback;
  const dense = steps.length > 4;
  return (
    <View
      style={style}
      accessible
      accessibilityLabel={`Progress: ${steps.map((step) => `${step.label} ${stateWord(step.state)}`).join(', ')}`}
    >
      <View style={s.stripColumns}>
        {steps.map((step, index) => {
          const color =
            step.state === 'done'
              ? COLORS.forest
              : step.state === 'current'
                ? COLORS.ink
                : step.state === 'failed'
                  ? COLORS.error
                  : COLORS.softHigh;
          const labelColor =
            step.state === 'failed'
              ? COLORS.error
              : step.state === 'upcoming'
                ? COLORS.textMuted
                : step.state === 'current'
                  ? COLORS.ink
                  : COLORS.textSecondary;
          return (
            <View
              key={step.key ?? step.label}
              style={[s.stripColumn, index < steps.length - 1 ? s.stripColumnGap : null]}
            >
              <View style={[s.segment, { backgroundColor: color }]} />
              <Text
                numberOfLines={2}
                style={[
                  s.stripLabel,
                  dense ? s.stripLabelDense : null,
                  {
                    color: labelColor,
                    fontFamily:
                      step.state === 'current' ? fontFamily.bold : fontFamily.semiBold,
                  },
                ]}
              >
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>
      {text ? (
        <Text style={s.stripCaption} numberOfLines={1}>
          {text}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  tracker: {
    backgroundColor: COLORS.soft,
    borderRadius: radius.xl,
    padding: spacing.md,
  },
  stepRow: { flexDirection: 'row', alignItems: 'stretch' },
  rail: {
    width: RAIL_WIDTH,
    alignItems: 'center',
    position: 'relative',
  },
  railLine: {
    position: 'absolute',
    left: (RAIL_WIDTH - 2) / 2,
    width: 2,
    backgroundColor: COLORS.outline,
  },
  dotSlot: {
    width: RAIL_WIDTH,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  dot: { width: 9, height: 9, borderRadius: radius.pill },
  dotUpcoming: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.outlineStrong,
  },
  halo: {
    width: 17,
    height: 17,
    borderRadius: radius.pill,
    backgroundColor: COLORS.successContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBody: { flex: 1, minWidth: 0, paddingLeft: spacing.sm },
  stepBodySpaced: { paddingBottom: spacing.md },
  label: { fontSize: 15, lineHeight: 20 },
  detail: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  stripColumns: { flexDirection: 'row', alignItems: 'flex-start' },
  stripColumn: { flex: 1, minWidth: 0 },
  stripColumnGap: { marginRight: 4 },
  segment: { height: 6, borderRadius: 3 },
  stripLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'center',
    marginTop: 4,
  },
  stripLabelDense: { fontSize: 9, lineHeight: 12, marginTop: 3 },
  stripCaption: {
    fontFamily: fontFamily.mono,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.textSecondary,
    marginTop: 6,
  },
});
