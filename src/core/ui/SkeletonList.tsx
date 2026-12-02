import { StyleSheet, View } from 'react-native';
import { COLORS, shadow, spacing } from '@/src/core/theme';
import { Skeleton } from './Skeleton';

/** White floating card rows with a shimmer, used while a list loads. */
export function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <View style={s.list}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={s.row}>
          <Skeleton width={42} height={42} radius={14} />
          <View style={s.body}>
            <Skeleton width="62%" height={14} radius={7} />
            <Skeleton width="84%" height={10} radius={5} style={{ marginTop: 8 }} />
          </View>
          <Skeleton width={38} height={16} radius={8} />
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 76,
    padding: 16,
    borderRadius: 24,
    backgroundColor: COLORS.surface,
    ...shadow.sm,
  },
  body: { flex: 1 },
});
