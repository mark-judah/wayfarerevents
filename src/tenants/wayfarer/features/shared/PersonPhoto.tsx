import { Image, StyleSheet, Text, View } from 'react-native';
import { absoluteFileUrl } from '@/src/core/api/file-url';
import { API_URL } from '@/src/core/config';
import { COLORS, fontFamily } from '@/src/core/theme';
import { initials } from '@/src/tenants/wayfarer/lib/format';

/** A crew/person photo from Employee.image, with initials as the fallback. */
export function PersonPhoto({
  photo,
  name,
  size = 44,
}: {
  photo?: string | null;
  name?: string | null;
  size?: number;
}) {
  const uri = absoluteFileUrl(photo, API_URL);
  const radius = size / 2;
  if (uri) {
    return (
      <Image
        source={{ uri }}
        accessibilityLabel={`${name ?? 'Person'} photo`}
        resizeMode="cover"
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: COLORS.surfaceVariant }}
      />
    );
  }
  return (
    <View
      style={[
        s.fallback,
        { width: size, height: size, borderRadius: radius },
      ]}
    >
      <Text style={[s.text, { fontSize: Math.max(10, Math.round(size * 0.32)) }]}>
        {initials(name)}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  fallback: {
    backgroundColor: COLORS.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: fontFamily.extraBold,
    color: COLORS.onPrimary,
  },
});
