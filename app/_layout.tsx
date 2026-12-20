import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import 'react-native-reanimated';
import { ToastProvider } from '@/src/core/ui/Toast';
import { DialogHost } from '@/src/core/ui/DialogHost';
import { OfflineBanner } from '@/src/core/ui/OfflineBanner';
import { useAuthStore } from '@/src/core/auth/store';
import { useNetworkStore } from '@/src/core/network/store';
import { useSessionReset } from '@/src/composition/session-reset';
import { COLORS } from '@/src/core/theme';
import { homeRouteForRole, resolveRole } from '@/src/tenants/wayfarer/navigation';

// Hold the native splash until fonts + auth hydrated.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    SpaceMono_400Regular,
    SpaceMono_700Bold,
  });

  const hydrate = useAuthStore((s) => s.hydrate);
  const hasSession = useAuthStore((s) => s.hasSession);
  const hydrated = useAuthStore((s) => s.hydrated);
  const biometricLocked = useAuthStore((s) => s.biometricLocked);
  const roles = useAuthStore((s) => s.roles);
  const initNetwork = useNetworkStore((s) => s.init);

  const segments = useSegments();
  const router = useRouter();
  useSessionReset();

  useEffect(() => {
    hydrate();
    initNetwork();
  }, [hydrate, initNetwork]);

  useEffect(() => {
    if (fontsLoaded && hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, hydrated]);

  // Auth gate: no session -> login; biometric lock -> unlock; else tabs.
  useEffect(() => {
    if (!hydrated) return;
    const first = segments[0] as string | undefined;
    if (!hasSession) {
      if (first !== 'login') router.replace('/login');
      return;
    }
    if (biometricLocked) {
      if (first !== 'biometric-lock') router.replace('/biometric-lock');
      return;
    }
    if (first === 'login' || first === 'biometric-lock' || first === undefined || first === '') {
      router.replace(homeRouteForRole(resolveRole(roles)) as never);
    }
  }, [hydrated, hasSession, biometricLocked, segments, router, roles]);

  if (!fontsLoaded || !hydrated) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
              gestureEnabled: true,
              contentStyle: { backgroundColor: COLORS.bg },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            <Stack.Screen name="biometric-lock" options={{ animation: 'fade' }} />
            <Stack.Screen name="enable-biometrics" />
            <Stack.Screen name="attendance" />
            <Stack.Screen name="attendance/[id]" />
            <Stack.Screen name="attendance/breakdown" />
            <Stack.Screen name="shift-settings" />
            <Stack.Screen name="contacts" />
            <Stack.Screen name="enquiries" />
            <Stack.Screen name="events-browse" />
            <Stack.Screen name="claims-book" />
            <Stack.Screen name="gate/new" options={{ presentation: 'modal' }} />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="event/new" />
            <Stack.Screen name="event/edit" />
            <Stack.Screen name="event/[id]" />
            <Stack.Screen name="enquiry/new" />
            <Stack.Screen name="casual/new" />
            <Stack.Screen name="crew/edit" />
            <Stack.Screen name="crew/add" />
            <Stack.Screen name="crew/photo" />
            <Stack.Screen name="team/[id]" />
            <Stack.Screen name="claim/new" />
            <Stack.Screen name="claim/[id]" />
            <Stack.Screen name="claim/pay" />
            <Stack.Screen name="po/new" />
            <Stack.Screen name="cost-center/new" />
            <Stack.Screen name="vehicle/new" />
            <Stack.Screen name="breakage/new" />
            <Stack.Screen name="payroll/pay" />
            <Stack.Screen name="supplier/new" />
            <Stack.Screen name="customer/new" />
            <Stack.Screen name="item/new" />
            <Stack.Screen name="master-data" />
            <Stack.Screen name="sales" />
            <Stack.Screen name="order/new" />
            <Stack.Screen name="invoice/new" />
            <Stack.Screen name="quotation/new" />
            <Stack.Screen name="receipt/new" />
            <Stack.Screen name="enquiry/[id]" />
            <Stack.Screen name="casual/[id]" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="impersonate" />
            <Stack.Screen name="change-password" />
          </Stack>
          <OfflineBanner />
          <DialogHost />
        </ToastProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
