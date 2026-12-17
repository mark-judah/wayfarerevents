import { useEffect } from 'react';
import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useAuthStore } from '@/src/core/auth/store';
import { BrandLoader } from '@/src/core/ui/BrandLoader';
import { COLORS } from '@/src/core/theme';
import { homeRouteForRole, resolveRole } from '@/src/tenants/wayfarer/navigation';

export default function Index() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const hasSession = useAuthStore((s) => s.hasSession);
  const biometricLocked = useAuthStore((s) => s.biometricLocked);
  const roles = useAuthStore((s) => s.roles);
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    if (!hydrated) hydrate();
  }, [hydrated, hydrate]);

  if (!hydrated) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: COLORS.bg,
        }}
      >
        <BrandLoader label="Loading Wayfarer Field" />
      </View>
    );
  }

  if (!hasSession) return <Redirect href="/login" />;
  if (biometricLocked) return <Redirect href="/biometric-lock" />;
  return <Redirect href={homeRouteForRole(resolveRole(roles)) as never} />;
}
