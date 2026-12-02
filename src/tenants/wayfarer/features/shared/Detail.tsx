import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, shadow, spacing } from '@/src/core/theme';

type MetaLine = {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
};

/**
 * Flat editorial header used by every detail screen: status chips, a large
 * title and metadata sit directly on the canvas instead of inside a hero card.
 */
export function DetailHero({
  chips,
  title,
  subtitle,
  meta = [],
}: {
  chips?: ReactNode;
  title: string;
  subtitle?: string | null;
  meta?: MetaLine[];
}) {
  return (
    <View style={s.hero}>
      {chips ? <View style={s.chips}>{chips}</View> : null}
      <Text style={s.title}>{title}</Text>
      {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
      {meta.length ? (
        <View style={s.metaBlock}>
          {meta.map((line) => (
            <View key={`${line.icon}-${line.text}`} style={s.metaRow}>
              <Ionicons name={line.icon} size={15} color={COLORS.textMuted} />
              <Text style={s.metaText} numberOfLines={2}>{line.text}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** One white summary surface per detail screen, holding the key figures. */
export function SummaryCard({ children }: { children: ReactNode }) {
  return <View style={s.summary}>{children}</View>;
}

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={s.section}>
      <View style={s.sectionHead}>
        <Text style={s.sectionTitle}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function DetailRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={[s.rowValue, tone ? { color: tone } : null]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

export function DetailNote({ children }: { children: ReactNode }) {
  return <Text style={s.note}>{children}</Text>;
}

const s = StyleSheet.create({
  hero: { marginBottom: spacing.lg },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    minHeight: 24,
  },
  title: {
    fontFamily: fontFamily.extraBold,
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -0.7,
    color: COLORS.text,
    marginTop: spacing.sm,
  },
  subtitle: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  metaBlock: { gap: 5, marginTop: spacing.md },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  metaText: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  summary: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  section: { marginBottom: spacing.lg },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    fontFamily: fontFamily.extraBold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.2,
    color: COLORS.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  rowLabel: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  rowValue: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.text,
    textAlign: 'right',
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textMuted,
    marginTop: spacing.sm,
  },
});
