import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';

const MARK = require('@/assets/wayfarer-mark.png');

/**
 * The launch loader: the Wayfarer monogram held inside a slowly turning
 * brand-green arc. Distinct from the app icon and the splash mark, which are
 * static, but built from the same logo.
 */
export function BrandLoader({
  label,
  size = 92,
}: {
  label?: string;
  size?: number;
}) {
  const spin = useState(() => new Animated.Value(0))[0];
  const breathe = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    spinLoop.start();
    breatheLoop.start();
    return () => {
      spinLoop.stop();
      breatheLoop.stop();
    };
  }, [breathe, spin]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.03] });

  return (
    <View style={s.wrap} accessibilityRole="progressbar" accessibilityLabel={label ?? 'Loading'}>
      <View style={{ width: size, height: size }}>
        <Animated.View
          style={[
            s.arc,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              transform: [{ rotate }],
            },
          ]}
        />
        <View
          style={[
            s.track,
            { width: size - 8, height: size - 8, borderRadius: (size - 8) / 2 },
          ]}
        />
        <View style={[s.markWrap, { width: size, height: size }]}>
          <Animated.Image
            source={MARK}
            resizeMode="contain"
            style={[s.mark, { width: size * 0.52, height: size * 0.52, transform: [{ scale }] }]}
          />
        </View>
      </View>
      {label ? <Text style={s.label}>{label}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.md },
  arc: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderWidth: 3,
    borderColor: 'transparent',
    borderTopColor: COLORS.brand,
    borderRightColor: COLORS.brand,
  },
  track: {
    position: 'absolute',
    top: 4,
    left: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  markWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { opacity: 0.95 },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
