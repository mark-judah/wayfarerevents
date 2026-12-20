import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

const RADII = [30, 48, 66, 84, 102, 120, 138];

/** Concentric line rings that sit in the top-right corner of the header. */
export function HeaderRings({
  width = 230,
  height = 200,
  style,
}: {
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Svg
      width={width}
      height={height}
      pointerEvents="none"
      style={[{ position: 'absolute', right: -12, top: -8 }, style]}
    >
      {RADII.map((r) => (
        <Circle
          key={r}
          cx={width - 36}
          cy={20}
          r={r}
          stroke="#9DBB86"
          strokeOpacity={0.34}
          strokeWidth={1}
          fill="none"
        />
      ))}
    </Svg>
  );
}
