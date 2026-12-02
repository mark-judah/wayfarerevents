import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  LibreBaskerville_400Regular,
  LibreBaskerville_700Bold,
} from '@expo-google-fonts/libre-baskerville';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import 'react-native-reanimated';
import { ToastProvider } from '@/src/core/ui/Toast';
import { DialogHost } from '@/src/core/ui/DialogHost';
import { OfflineBanner } from '@/src/core/ui/OfflineBanner';
import { useAuthStore } from '@/src/core/auth/store';
import { useNetworkStore } from '@/src/core/network/store';
import { useSessionReset } from '@/src/composition/session-reset';
import { COLORS } from '@/src/core/theme';

// Hold the native splash until fonts + auth hydrated.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    LibreBaskerville_400Regular,
    LibreBaskerville_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_700Bold,
  });

  const hydrate = useAuthStore((s) => s.hydrate);
  const hasSession = useAuthStore((s) => s.hasSession);
  const hydrated = useAuthStore((s) => s.hydrated);
  const biometricLocked = useAuthStore((s) => s.biometricLocked);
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
      router.replace('/(tabs)/home');
    }
  }, [hydrated, hasSession, biometricLocked, segments, router]);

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
            <Stack.Screen name="security" />
            <Stack.Screen name="attendance" />
            <Stack.Screen name="attendance/[id]" />
            <Stack.Screen name="contacts" />
            <Stack.Screen name="gate/new" options={{ presentation: 'modal' }} />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="event/new" />
            <Stack.Screen name="event/edit" />
            <Stack.Screen name="event/[id]" />
            <Stack.Screen name="enquiry/new" />
            <Stack.Screen name="casual/new" />
            <Stack.Screen name="claim/new" />
            <Stack.Screen name="claim/[id]" />
            <Stack.Screen name="enquiry/[id]" />
            <Stack.Screen name="casual/[id]" />
            <Stack.Screen name="change-password" />
            <Stack.Screen name="debug-log" options={{ presentation: 'modal' }} />
          </Stack>
          <OfflineBanner />
          <DialogHost />
        </ToastProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
