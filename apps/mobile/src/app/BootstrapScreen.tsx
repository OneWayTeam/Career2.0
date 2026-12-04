import React from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { resolveTheme } from '@career-nav/design-tokens';
import { hasPermission } from '@career-nav/domain';
import { Compass } from 'lucide-react-native';

export function BootstrapScreen(): React.JSX.Element {
  const colorScheme = useColorScheme();
  const theme = resolveTheme(colorScheme === 'dark' ? 'dark' : 'light');
  const canReadCatalog = hasPermission('STUDENT', undefined, 'catalog:read');

  return (
    <View
      testID="bootstrap-root"
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radii.lg,
            padding: theme.spacing[20],
          },
        ]}
      >
        <View
          style={[
            styles.iconBadge,
            {
              backgroundColor: theme.colors.primarySubtle,
              borderRadius: theme.radii.md,
            },
          ]}
        >
          <Compass size={24} color={theme.colors.brandBlue} />
        </View>
        <Text
          style={[
            styles.title,
            {
              color: theme.colors.textPrimary,
              fontSize: theme.typography.section.fontSize,
              lineHeight: theme.typography.section.lineHeight,
            },
          ]}
        >
          Карьерный навигатор ГУАП
        </Text>
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textSecondary,
              fontSize: theme.typography.bodySmall.fontSize,
              lineHeight: theme.typography.bodySmall.lineHeight,
            },
          ]}
        >
          Navigator v02 • Мобильное приложение готово к сборке фич
        </Text>
        {canReadCatalog ? (
          <Text
            testID="bootstrap-status"
            style={[
              styles.status,
              {
                color: theme.colors.success,
                fontSize: theme.typography.caption.fontSize,
              },
            ]}
          >
            Доменный слой и токены темы подключены
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    gap: 12,
  },
  iconBadge: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    fontWeight: '400',
  },
  status: {
    fontWeight: '500',
  },
});
