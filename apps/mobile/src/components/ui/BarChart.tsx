import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme';
import { Text } from './Text';

export type BarChartTone =
  'primary' | 'secondary' | 'tertiary' | 'accent' | 'positive' | 'caution' | 'error';

export interface BarChartDatum {
  label: string;
  value: number;
  target?: number;
  tone?: BarChartTone;
}

export interface BarChartProps {
  data: readonly BarChartDatum[];
  maxValue?: number;
  orientation?: 'horizontal' | 'vertical';
  width?: number;
  height?: number;
  showValues?: boolean;
  unit?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function BarChart({
  data,
  maxValue,
  orientation = 'horizontal',
  width = 320,
  height,
  showValues = true,
  unit = '',
  accessibilityLabel = 'Диаграмма показателей',
  style,
  testID,
}: BarChartProps): React.ReactElement {
  const { theme } = useTheme();

  if (data.length === 0) {
    return (
      <View testID={testID} style={[styles.empty, style]}>
        <Text variant="caption" color="textSecondary">
          Нет данных для отображения
        </Text>
      </View>
    );
  }

  const computedMax =
    maxValue ?? Math.max(1, ...data.map((item) => Math.max(item.value, item.target ?? 0)));

  const resolveToneColor = (tone: BarChartTone = 'primary'): string => {
    switch (tone) {
      case 'primary':
        return theme.colors.chartPrimary;
      case 'secondary':
        return theme.colors.chartSecondary;
      case 'tertiary':
        return theme.colors.chartTertiary;
      case 'accent':
        return theme.colors.chartAccent;
      case 'positive':
        return theme.colors.chartPositive;
      case 'caution':
        return theme.colors.chartCaution;
      case 'error':
        return theme.colors.error;
    }
  };

  if (orientation === 'vertical') {
    const chartHeight = height ?? 180;
    const topPadding = 20;
    const bottomPadding = 28;
    const sidePadding = 12;
    const plotHeight = Math.max(40, chartHeight - topPadding - bottomPadding);
    const plotWidth = Math.max(80, width - sidePadding * 2);
    const slotWidth = plotWidth / data.length;
    const barWidth = Math.min(32, Math.max(12, slotWidth * 0.52));

    const gridSteps = [0, 0.5, 1];

    return (
      <View
        testID={testID}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={[styles.container, style]}
      >
        <Svg width="100%" height={chartHeight} viewBox={`0 0 ${width} ${chartHeight}`}>
          {gridSteps.map((step) => {
            const y = topPadding + plotHeight * (1 - step);
            return (
              <Line
                key={`grid-${step}`}
                x1={sidePadding}
                y1={y}
                x2={width - sidePadding}
                y2={y}
                stroke={theme.colors.chartGrid}
                strokeWidth={1}
                strokeDasharray={step === 0 ? undefined : '3 3'}
              />
            );
          })}

          {data.map((item, index) => {
            const ratio = Math.max(0, Math.min(1, item.value / computedMax));
            const barHeight = Math.max(2, ratio * plotHeight);
            const x = sidePadding + index * slotWidth + (slotWidth - barWidth) / 2;
            const y = topPadding + (plotHeight - barHeight);

            const targetRatio =
              item.target !== undefined
                ? Math.max(0, Math.min(1, item.target / computedMax))
                : null;
            const targetY =
              targetRatio !== null ? topPadding + plotHeight * (1 - targetRatio) : null;

            return (
              <G key={`${item.label}-${index}`}>
                <Rect
                  x={x}
                  y={topPadding}
                  width={barWidth}
                  height={plotHeight}
                  rx={6}
                  fill={theme.colors.chartTrack}
                  fillOpacity={0.5}
                />
                <Rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={6}
                  fill={resolveToneColor(item.tone)}
                />
                {targetY !== null ? (
                  <Line
                    x1={x - 3}
                    y1={targetY}
                    x2={x + barWidth + 3}
                    y2={targetY}
                    stroke={theme.colors.chartSecondary}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                  />
                ) : null}
                {showValues ? (
                  <SvgText
                    x={x + barWidth / 2}
                    y={Math.max(12, y - 6)}
                    fontFamily={theme.typography.caption.fontFamily}
                    fontSize={11}
                    fill={theme.colors.textPrimary}
                    textAnchor="middle"
                  >
                    {`${Math.round(item.value)}${unit}`}
                  </SvgText>
                ) : null}
                <SvgText
                  x={x + barWidth / 2}
                  y={chartHeight - 8}
                  fontFamily={theme.typography.micro.fontFamily}
                  fontSize={11}
                  fill={theme.colors.textSecondary}
                  textAnchor="middle"
                >
                  {item.label}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </View>
    );
  }

  const rowHeight = 44;
  const chartHeight = height ?? data.length * rowHeight;
  const barHeight = 8;

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.container, style]}
    >
      <Svg width="100%" height={chartHeight} viewBox={`0 0 ${width} ${chartHeight}`}>
        {data.map((item, index) => {
          const yBase = index * rowHeight;
          const barY = yBase + 22;
          const ratio = Math.max(0, Math.min(1, item.value / computedMax));
          const fillWidth = Math.max(2, ratio * width);
          const targetRatio =
            item.target !== undefined ? Math.max(0, Math.min(1, item.target / computedMax)) : null;
          const targetX = targetRatio !== null ? targetRatio * width : null;

          return (
            <G key={`${item.label}-${index}`}>
              <SvgText
                x={0}
                y={yBase + 14}
                fontFamily={theme.typography.caption.fontFamily}
                fontSize={12}
                fill={theme.colors.textPrimary}
              >
                {item.label}
              </SvgText>

              {showValues ? (
                <SvgText
                  x={width}
                  y={yBase + 14}
                  fontFamily={theme.typography.caption.fontFamily}
                  fontSize={12}
                  fill={theme.colors.textSecondary}
                  textAnchor="end"
                >
                  {`${Math.round(item.value)}${unit}`}
                </SvgText>
              ) : null}

              <Rect
                x={0}
                y={barY}
                width={width}
                height={barHeight}
                rx={4}
                fill={theme.colors.chartTrack}
              />

              <Rect
                x={0}
                y={barY}
                width={fillWidth}
                height={barHeight}
                rx={4}
                fill={resolveToneColor(item.tone)}
              />

              {targetX !== null ? (
                <Line
                  x1={targetX}
                  y1={barY - 3}
                  x2={targetX}
                  y2={barY + barHeight + 3}
                  stroke={theme.colors.chartSecondary}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              ) : null}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  empty: {
    paddingVertical: 16,
    alignItems: 'center',
  },
});
