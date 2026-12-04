import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AnimatedScreen, AppHeader, BrandLogo, Screen, Text } from '@/components/ui';
import { useTheme } from '@/theme';

export interface AuthScaffoldProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  brandSlot?: React.ReactNode;
  children: React.ReactNode;
  testID?: string;
}

export function AuthScaffold({
  title,
  subtitle,
  onBack,
  brandSlot,
  children,
  testID,
}: AuthScaffoldProps): React.ReactElement {
  const { theme } = useTheme();

  return (
    <Screen scroll keyboardAvoiding padded testID={testID}>
      <AppHeader
        title="Карьерный навигатор"
        subtitle="Колледж ГУАП · СПО"
        onBack={onBack}
        rightAction={brandSlot ?? <BrandLogo size={32} variant="badge" />}
        style={{ marginHorizontal: -theme.spacing[20] }}
      />

      <AnimatedScreen style={styles.contentWrap}>
        <View style={{ marginTop: theme.spacing[20], marginBottom: theme.spacing[24] }}>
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
      </AnimatedScreen>
    </Screen>
  );
}

const styles = StyleSheet.create({
  contentWrap: {
    flex: 1,
  },
});
