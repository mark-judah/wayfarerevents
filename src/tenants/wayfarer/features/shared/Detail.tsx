import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTokens } from '@/src/core/theme';

type MetaLine = {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
};

/** Unboxed editorial header for detail screens. */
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
  const t = useTokens();
  return (
    <View style={{ marginBottom: t.spacing[5], marginTop: t.spacing[2] }}>
      {chips ? <View style={[s.chips, { gap: t.spacing[2], marginBottom: t.spacing[3] }]}>{chips}</View> : null}
      <Text
        style={{
          color: t.colors.textPrimary,
          ...t.typography.title1,
        }}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text
          style={{
            color: t.colors.textSecondary,
            ...t.typography.bodyMedium,
            marginTop: t.spacing[2],
          }}
        >
          {subtitle}
        </Text>
      ) : null}
      {meta.length ? (
        <View style={{ marginTop: t.spacing[3], gap: t.spacing[1] }}>
          {meta.map((line) => (
            <View key={`${line.icon}-${line.text}`} style={[s.metaRow, { gap: t.spacing[2] }]}>
              <Ionicons name={line.icon} size={14} color={t.colors.textTertiary} />
              <Text
                numberOfLines={2}
                style={{
                  flex: 1,
                  color: t.colors.textSecondary,
                  ...t.typography.bodySm,
                }}
              >
                {line.text}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function SummaryCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  return (
    <View
      style={[
        {
          backgroundColor: t.colors.surfaceCard,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: t.colors.borderPrimary,
          padding: 16,
          marginBottom: 16,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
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
  const t = useTokens();
  return (
    <View style={{ marginBottom: t.spacing[5] }}>
      <View style={[s.sectionHead, { marginBottom: t.spacing[2], gap: t.spacing[2] }]}>
        <Text
          style={{
            color: t.colors.textPrimary,
            ...t.typography.headingSmallEmphasized,
          }}
        >
          {title}
        </Text>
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
  const t = useTokens();
  return (
    <View
      style={[
        s.row,
        {
          paddingVertical: t.spacing[3],
          gap: t.spacing[4],
          borderBottomColor: t.colors.borderSecondary,
        },
      ]}
    >
      <Text
        style={{
          color: t.colors.textSecondary,
          ...t.typography.bodySm,
        }}
      >
        {label}
      </Text>
      <Text
        numberOfLines={2}
        style={{
          color: tone ?? t.colors.textPrimary,
          ...t.typography.bodyMedium,
          fontFamily: t.fontFamilies.sans600,
          textAlign: 'right',
          flexShrink: 1,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export function DetailNote({ children }: { children: ReactNode }) {
  const t = useTokens();
  return (
    <Text
      style={{
        color: t.colors.textSecondary,
        ...t.typography.bodySm,
        marginTop: t.spacing[2],
      }}
    >
      {children}
    </Text>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
