import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Card, type CardVariant } from './Card';
import { Text, type TextColorKey } from './Text';

export type StatTileDeltaTone = 'neutral' | 'success' | 'warning' | 'error';

export interface StatTileProps {
  label: string;
  value: string | number;
  delta?: string;
  deltaTone?: StatTileDeltaTone;
  icon?: React.ReactNode;
  variant?: Extract<CardVariant, 'surface' | 'subtle' | 'goal'>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function StatTile({
  label,
  value,
  delta,
  deltaTone = 'neutral',
  icon,
  variant = 'surface',
  style,
  testID,
}: StatTileProps): React.ReactElement {
  const { theme } = useTheme();

  const resolveDeltaColor = (): TextColorKey => {
    switch (deltaTone) {
      case 'success':
        return 'success';
      case 'warning':
        return 'warning';
      case 'error':
        return 'error';
      case 'neutral':
        return 'textSecondary';
    }
  };

  return (
    <Card variant={variant} padding={16} style={style} testID={testID}>
      <View style={[styles.headerRow, { gap: theme.spacing[8] }]}>
        <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.label}>
          {label}
        </Text>
        {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
      </View>

      <Text variant="metric" color="textPrimary" tabular style={{ marginTop: theme.spacing[8] }}>
        {String(value)}
      </Text>

      {delta ? (
        <Text
          variant="caption"
          color={resolveDeltaColor()}
          tabular
          style={{ marginTop: theme.spacing[4] }}
        >
          {delta}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    flex: 1,
  },
  iconSlot: {
    width: 16,
    height: 16,
    opacity: 0.55,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
