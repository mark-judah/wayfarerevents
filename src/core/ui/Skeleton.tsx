import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { borderRadius as radii } from '@/src/core/theme';

/**
 * A placeholder block with a light sweeping across it while content loads.
 * `dark` is for blocks sitting on a forest hero surface.
 */
export function Skeleton({
  width = '100%',
  height = 14,
  radius = radii.sm,
  dark = false,
  style,
}: {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  dark?: boolean;
  style?: ViewStyle;
}) {
  const progress = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1350,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [progress]);

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-180, 520],
  });

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: dark ? 'rgba(255, 255, 255, 0.11)' : '#E9EEE1',
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Animated.View style={[s.shimmer, { transform: [{ translateX }] }]}>
        <LinearGradient
          colors={
            dark
              ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0)']
              : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 160,
  },
});
