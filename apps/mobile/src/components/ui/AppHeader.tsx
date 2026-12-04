import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { IconButton } from './IconButton';
import { Text } from './Text';

export interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  leftSlot?: React.ReactNode;
  rightAction?: React.ReactNode;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function AppHeader({
  title,
  subtitle,
  onBack,
  backAccessibilityLabel = 'Назад',
  leftSlot,
  rightAction,
  bordered = true,
  style,
  testID,
}: AppHeaderProps): React.ReactElement {
  const { theme } = useTheme();

  return (
    <View
      testID={testID}
      accessibilityRole="header"
      style={[
        styles.container,
        {
          minHeight: theme.touchTargets.headerHeight,
          backgroundColor: theme.colors.surface,
          paddingHorizontal: theme.spacing[12],
          borderBottomWidth: bordered ? 1 : 0,
          borderBottomColor: theme.colors.border,
          gap: theme.spacing[8],
        },
        style,
      ]}
    >
      {onBack ? (
        <IconButton
          icon={<ArrowLeft size={22} color={theme.colors.textPrimary} strokeWidth={1.75} />}
          accessibilityLabel={backAccessibilityLabel}
          onPress={onBack}
          variant="ghost"
          testID={testID ? `${testID}-back` : undefined}
        />
      ) : leftSlot ? (
        <View style={styles.slot}>{leftSlot}</View>
      ) : (
        <View style={{ width: theme.spacing[8] }} />
      )}

      <View style={styles.titleContainer}>
        <Text variant="brand" color="textPrimary" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {rightAction ? <View style={styles.slot}>{rightAction}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
