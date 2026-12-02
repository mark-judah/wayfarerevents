import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, COLORS, fontFamily, fontSize, shadow, spacing } from '@/src/core/theme';

type ToastKind = 'success' | 'error' | 'info';

type ToastState = { kind: ToastKind; message: string } | null;

type ToastContextValue = {
  showSuccess: (message: string) => void;
  showError: (message: string) => void;
  showInfo: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ToastState>(null);
  const anim = useState(() => new Animated.Value(0))[0];
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const present = useCallback(
    (next: ToastState) => {
      if (timer.current) clearTimeout(timer.current);
      setState(next);
      Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
      const ms = next?.kind === 'error' ? 5000 : 2600;
      timer.current = setTimeout(() => {
        Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
          setState(null);
        });
      }, ms);
    },
    [anim],
  );

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const value: ToastContextValue = {
    showSuccess: (message) => present({ kind: 'success', message }),
    showError: (message) => present({ kind: 'error', message }),
    showInfo: (message) => present({ kind: 'info', message }),
  };

  const iconName: keyof typeof Ionicons.glyphMap =
    state?.kind === 'success'
      ? 'checkmark-circle'
      : state?.kind === 'error'
        ? 'alert-circle'
        : 'information-circle';
  const tint =
    state?.kind === 'success'
      ? COLORS.successContainer
      : state?.kind === 'error'
        ? COLORS.errorContainer
        : COLORS.infoContainer;

  return (
    <ToastContext.Provider value={value}>
      {children}
      {state ? (
        <View pointerEvents="none" style={styles.wrap}>
          <Animated.View
            style={[
              styles.toast,
              {
                opacity: anim,
                transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
              },
            ]}
          >
            <Ionicons name={iconName} size={18} color={tint} />
            <Text style={styles.text} numberOfLines={state.kind === 'error' ? 8 : 4}>
              {state.message}
            </Text>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 96,
    paddingHorizontal: spacing.lg,
    zIndex: 9999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.sm,
    backgroundColor: COLORS.inverseSurface,
    ...shadow.md,
    maxWidth: '90%',
  },
  text: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.inverseOnSurface,
    flexShrink: 1,
  },
});
