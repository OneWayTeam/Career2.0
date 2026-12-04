import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { IconButton, Screen, Text } from '@/components/ui';
import { useTheme } from '@/theme';

export interface AuthScaffoldProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: React.ReactNode;
  testID?: string;
}

export function AuthScaffold({
  title,
  subtitle,
  onBack,
  children,
  testID,
}: AuthScaffoldProps): React.ReactElement {
  const { theme } = useTheme();

  return (
    <Screen scroll keyboardAvoiding padded testID={testID}>
      <View style={[styles.backRow, { minHeight: theme.touchTargets.minSize }]}>
        {onBack ? (
          <IconButton
            testID={testID ? `${testID}-back` : undefined}
            icon={<ArrowLeft size={22} color={theme.colors.textPrimary} strokeWidth={1.75} />}
            accessibilityLabel="Назад"
            onPress={onBack}
          />
        ) : null}
      </View>

      <View style={{ marginTop: theme.spacing[8], marginBottom: theme.spacing[24] }}>
        <Text variant="mobileTitle" color="textPrimary" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="body" color="textSecondary" style={{ marginTop: theme.spacing[8] }}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
