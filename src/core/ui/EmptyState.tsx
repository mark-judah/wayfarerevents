import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTokens } from '@/src/core/theme';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
};

export function EmptyState({ icon, title, body }: Props) {
  const t = useTokens();
  return (
    <View style={[s.wrap, { paddingTop: t.spacing[10], paddingHorizontal: t.spacing[6] }]}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: t.radii.full,
          backgroundColor: t.colors.surfaceInput,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: t.spacing[4],
        }}
      >
        <Ionicons name={icon} size={24} color={t.colors.textSecondary} />
      </View>
      <Text
        style={{
          color: t.colors.textPrimary,
          ...t.typography.headingSmallEmphasized,
          textAlign: 'center',
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          color: t.colors.textSecondary,
          ...t.typography.bodySm,
          textAlign: 'center',
          marginTop: t.spacing[1],
          maxWidth: 300,
        }}
      >
        {body}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center' },
});
