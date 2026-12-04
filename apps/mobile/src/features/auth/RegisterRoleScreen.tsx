import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Building2, GraduationCap, Users, type LucideIcon } from 'lucide-react-native';
import type { UserRole } from '@career-nav/shared-types';
import { Button, Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { AuthScaffold } from './AuthScaffold';
import { useAuthNavigation, useAuthRoute } from './authNavigation';

export type RegisterableRole = Extract<UserRole, 'STUDENT' | 'PARENT' | 'ORGANIZATION'>;

interface RoleOption {
  role: RegisterableRole;
  title: string;
  description: string;
  Icon: LucideIcon;
}

const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    role: 'STUDENT',
    title: 'Ученик или абитуриент',
    description:
      'Проходите диагностику, пробуйте профессии на практике и считайте шансы поступления в ГУАП',
    Icon: GraduationCap,
  },
  {
    role: 'PARENT',
    title: 'Родитель',
    description:
      'Следите за прогрессом ребёнка и подписывайте согласия по коду доступа из его профиля',
    Icon: Users,
  },
  {
    role: 'ORGANIZATION',
    title: 'Организация или работодатель',
    description:
      'Публикуйте профпробы и курсы, проверяйте работы учеников и ведите приёмную кампанию',
    Icon: Building2,
  },
];

export function RegisterRoleScreen(): React.ReactElement {
  const { theme } = useTheme();
  const navigation = useAuthNavigation();
  const params = useAuthRoute('RegisterRole');
  const [selected, setSelected] = useState<RegisterableRole | null>(null);

  return (
    <AuthScaffold
      testID="register-role-screen"
      title="Кто вы"
      subtitle="От роли зависят доступные разделы и поля регистрации"
      onBack={() => navigation.goBack()}
    >
      <View style={{ gap: theme.spacing[16] }}>
        {ROLE_OPTIONS.map((option) => {
          const isSelected = selected === option.role;
          return (
            <Card
              key={option.role}
              testID={`register-role-${option.role}`}
              selected={isSelected}
              onPress={() => setSelected(option.role)}
              accessibilityLabel={option.title}
            >
              <View
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing[12] }}
              >
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.primarySubtle
                        : theme.colors.surfaceSubtle,
                      borderRadius: theme.radii.md,
                    },
                  ]}
                >
                  <option.Icon
                    size={18}
                    color={isSelected ? theme.colors.primary : theme.colors.textSecondary}
                    strokeWidth={1.5}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="label" color={isSelected ? 'primary' : 'textPrimary'}>
                    {option.title}
                  </Text>
                  <Text
                    variant="caption"
                    color="textSecondary"
                    style={{ marginTop: theme.spacing[4] }}
                  >
                    {option.description}
                  </Text>
                </View>
              </View>
            </Card>
          );
        })}
      </View>

      <View style={{ marginTop: theme.spacing[24], gap: theme.spacing[12] }}>
        <Button
          testID="register-role-continue"
          label="Продолжить"
          fullWidth
          disabled={selected === null}
          onPress={() => {
            if (selected) {
              navigation.navigate('RegisterForm', {
                role: selected,
                inviteCode: params?.inviteCode,
              });
            }
          }}
        />
        <Button
          testID="register-role-login"
          label="Уже есть аккаунт"
          variant="ghost"
          fullWidth
          onPress={() => navigation.navigate('Login')}
        />
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  iconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
