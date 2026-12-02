import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { useDebugLogStore, type DebugLogEntry } from './debugLogStore';

function clock(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function pretty(value: unknown): string {
  if (value === undefined) return '—';
  try {
    const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
    return text.length > 6000 ? `${text.slice(0, 6000)}\n…` : text;
  } catch {
    return String(value);
  }
}

const STATUS_COLOR = {
  success: COLORS.success,
  error: COLORS.danger,
  info: COLORS.info,
} as const;

/** On-device request/response log, for support when the phone is off the cable. */
export function DebugLogScreen() {
  const entries = useDebugLogStore((s) => s.entries);
  const clear = useDebugLogStore((s) => s.clear);
  const [selected, setSelected] = useState<DebugLogEntry | null>(null);

  return (
    <Screen
      title="Request log"
      back
      headerRight={
        entries.length > 0 ? (
          <Pressable
            onPress={clear}
            hitSlop={8}
            style={s.clearBtn}
            accessibilityLabel="Clear request log"
            android_ripple={{ color: COLORS.primaryContainer, borderless: true }}
          >
            <Ionicons name="trash-outline" size={18} color={COLORS.textSecondary} />
          </Pressable>
        ) : null
      }
    >
      {entries.length === 0 ? (
        <Card>
          <View style={s.empty}>
            <View style={s.emptyIcon}>
              <Ionicons name="pulse-outline" size={32} color={COLORS.accent} />
            </View>
            <Text style={s.emptyTitle}>No requests yet</Text>
            <Text style={s.emptyBody}>
              Every request the app makes, and what came back, appears here.
            </Text>
          </View>
        </Card>
      ) : (
        <View style={s.list}>
          {entries.map((entry, index) => (
            <Pressable
              key={entry.id}
              onPress={() => setSelected(entry)}
              style={({ pressed }) => [
                s.row,
                index > 0 && s.rowDivider,
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={[s.dot, { backgroundColor: STATUS_COLOR[entry.status] }]} />
              <View style={s.rowBody}>
                <Text style={s.rowTitle} numberOfLines={1}>{entry.title}</Text>
                <Text style={s.rowMeta}>
                  {clock(entry.at)}
                  {entry.httpStatus ? ` · HTTP ${entry.httpStatus}` : ''}
                  {entry.durationMs ? ` · ${entry.durationMs}ms` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </Pressable>
          ))}
        </View>
      )}

      <Dialog
        visible={selected != null}
        onClose={() => setSelected(null)}
        closeButton
        align="left"
        title="Request detail"
        subtitle={selected?.title}
      >
        {selected ? (
          <>
            <DialogList>
              <DialogRow label="Status" value={`${selected.status}${selected.httpStatus ? ` · HTTP ${selected.httpStatus}` : ''}`} />
              <DialogRow label="Time" value={clock(selected.at)} />
              {selected.url ? <DialogRow label="URL" value={selected.url} /> : null}
              {selected.durationMs ? (
                <DialogRow label="Duration" value={`${selected.durationMs} ms`} />
              ) : null}
            </DialogList>
            <Text style={s.codeLabel}>Payload</Text>
            <Text style={s.code}>{pretty(selected.payload)}</Text>
            <Text style={s.codeLabel}>Response</Text>
            <Text style={s.code}>{pretty(selected.response)}</Text>
            {selected.context !== undefined ? (
              <>
                <Text style={s.codeLabel}>Context</Text>
                <Text style={s.code}>{pretty(selected.context)}</Text>
              </>
            ) : null}
          </>
        ) : null}
      </Dialog>
    </Screen>
  );
}

const s = StyleSheet.create({
  clearBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.xs },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyTitle: { fontFamily: fontFamily.medium, fontSize: fontSize.lg, color: COLORS.text },
  emptyBody: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
    maxWidth: 280,
  },
  list: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowBody: { flex: 1 },
  rowTitle: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  rowMeta: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textMuted, marginTop: 1 },
  codeLabel: {
    alignSelf: 'stretch',
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  code: {
    alignSelf: 'stretch',
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.textSecondary,
    backgroundColor: COLORS.primaryContainer,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
  },
});
