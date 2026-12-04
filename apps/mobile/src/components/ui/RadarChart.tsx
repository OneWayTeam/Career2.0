import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme';
import { Text } from './Text';

export interface RadarAxis {
  label: string;
  value: number;
  target?: number;
}

export interface RadarChartProps {
  axes: readonly RadarAxis[];
  maxValue?: number;
  size?: number;
  levels?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function polarToCartesian(
  centerX: number,
  centerY: number,
  radius: number,
  angleRadians: number,
): { x: number; y: number } {
  return {
    x: centerX + radius * Math.cos(angleRadians),
    y: centerY + radius * Math.sin(angleRadians),
  };
}

export function RadarChart({
  axes,
  maxValue = 100,
  size = 240,
  levels = 4,
  accessibilityLabel = 'Профиль компетенций',
  style,
  testID,
}: RadarChartProps): React.ReactElement {
  const { theme, isDark } = useTheme();

  if (axes.length < 3) {
    return (
      <View testID={testID} style={[styles.empty, style]}>
        <Text variant="caption" color="textSecondary">
          Недостаточно осей для построения профиля
        </Text>
      </View>
    );
  }

  const center = size / 2;
  const maxRadius = size * 0.34;
  const labelRadius = maxRadius + 18;
  const angleStep = (2 * Math.PI) / axes.length;
  const startAngle = -Math.PI / 2;
  const safeMax = Math.max(1, maxValue);

  const hasTarget = axes.some((axis) => axis.target !== undefined);

  const valuePoints = axes.map((axis, index) => {
    const ratio = Math.max(0, Math.min(1, axis.value / safeMax));
    return polarToCartesian(center, center, ratio * maxRadius, startAngle + index * angleStep);
  });

  const targetPoints = hasTarget
    ? axes.map((axis, index) => {
        const ratio = Math.max(0, Math.min(1, (axis.target ?? 0) / safeMax));
        return polarToCartesian(center, center, ratio * maxRadius, startAngle + index * angleStep);
      })
    : null;

  const toPointsAttr = (pts: readonly { x: number; y: number }[]): string =>
    pts.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.container, style]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G>
          {Array.from({ length: levels }, (_, levelIdx) => {
            const levelRadius = (maxRadius * (levelIdx + 1)) / levels;
            const ringPoints = axes.map((_, axisIdx) =>
              polarToCartesian(center, center, levelRadius, startAngle + axisIdx * angleStep),
            );
            const isOuterRing = levelIdx === levels - 1;
            return (
              <Polygon
                key={`ring-${levelIdx}`}
                points={toPointsAttr(ringPoints)}
                fill="none"
                stroke={theme.colors.chartGrid}
                strokeWidth={1}
                strokeDasharray={isOuterRing ? undefined : '3 3'}
              />
            );
          })}

          {axes.map((axis, index) => {
            const angle = startAngle + index * angleStep;
            const outer = polarToCartesian(center, center, maxRadius, angle);
            const labelPos = polarToCartesian(center, center, labelRadius, angle);
            const cos = Math.cos(angle);
            const textAnchor = cos > 0.2 ? 'start' : cos < -0.2 ? 'end' : 'middle';

            return (
              <G key={`axis-${axis.label}-${index}`}>
                <Line
                  x1={center}
                  y1={center}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={theme.colors.chartGrid}
                  strokeWidth={1}
                />
                <SvgText
                  x={labelPos.x}
                  y={labelPos.y + 4}
                  fontFamily={theme.typography.micro.fontFamily}
                  fontSize={11}
                  fill={theme.colors.textSecondary}
                  textAnchor={textAnchor}
                >
                  {axis.label}
                </SvgText>
              </G>
            );
          })}

          {targetPoints ? (
            <Polygon
              points={toPointsAttr(targetPoints)}
              fill={theme.colors.chartSecondary}
              fillOpacity={0.1}
              stroke={theme.colors.chartSecondary}
              strokeWidth={1.25}
              strokeDasharray="4 3"
            />
          ) : null}

          <Polygon
            points={toPointsAttr(valuePoints)}
            fill={theme.colors.chartPrimary}
            fillOpacity={isDark ? 0.22 : 0.14}
            stroke={theme.colors.chartPrimary}
            strokeWidth={1.75}
          />

          {valuePoints.map((pt, index) => (
            <Circle
              key={`dot-${index}`}
              cx={pt.x}
              cy={pt.y}
              r={3}
              fill={theme.colors.chartPrimary}
              stroke={theme.colors.surface}
              strokeWidth={1.5}
            />
          ))}
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    paddingVertical: 16,
    alignItems: 'center',
  },
});
