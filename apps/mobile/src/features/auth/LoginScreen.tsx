import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@career-nav/shared-validation';
import { Button, BrandLogo, FilterChips, Input, Text } from '@/components/ui';
import { DEMO_PASSWORD, DEMO_TOTP_CODE } from '@/services/mock';
import { normalizeError } from '@/services/api';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { AuthScaffold } from './AuthScaffold';
import {
  DEMO_ACCOUNTS,
  useAuthNavigation,
  useAuthRoute,
  type DemoAccountKey,
} from './authNavigation';

const DEMO_OPTIONS = (Object.keys(DEMO_ACCOUNTS) as DemoAccountKey[]).map((key) => ({
  value: key,
  label: DEMO_ACCOUNTS[key].label,
}));

export function LoginScreen(): React.ReactElement {
  const { theme } = useTheme();
  const navigation = useAuthNavigation();
  const params = useAuthRoute('Login');
  const login = useAuthStore((state) => state.login);
  const operatorLogin = useAuthStore((state) => state.operatorLogin);
  const isLoading = useAuthStore((state) => state.isLoading);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [requiresTotp, setRequiresTotp] = useState<boolean>(false);
  const [totpCode, setTotpCode] = useState<string>('');

  const { control, handleSubmit, setValue, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: params?.prefillEmail ?? '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      if (requiresTotp) {
        await operatorLogin({
          email: values.email,
          password: values.password,
          totpCode,
        });
        return;
      }
      await login(values);
    } catch (caught) {
      const normalized = normalizeError(caught);
      if (normalized.code === 'MFA_REQUIRED') {
        setRequiresTotp(true);
      }
      setSubmitError(normalized.message);
    }
  });

  const fillDemo = (key: DemoAccountKey): void => {
    setSubmitError(null);
    setValue('email', DEMO_ACCOUNTS[key].email, { shouldValidate: true });
    setValue('password', DEMO_PASSWORD, { shouldValidate: true });
    if (key === 'PLATFORM_ADMIN') {
      setRequiresTotp(true);
      setTotpCode(DEMO_TOTP_CODE);
    } else {
      setRequiresTotp(false);
      setTotpCode('');
    }
  };

  return (
    <AuthScaffold
      testID="login-screen"
      title="Вход в аккаунт"
      subtitle="Используйте почту, указанную при регистрации в навигаторе ГУАП"
      brandSlot={<BrandLogo size={34} variant="badge" testID="login-brand-logo" />}
      onBack={() => navigation.goBack()}
    >
      <View style={{ gap: theme.spacing[16] }}>
        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <Input
              testID="login-email"
              label="Электронная почта"
              placeholder="Email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={formState.errors.email?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <Input
              testID="login-password"
              label="Пароль"
              placeholder="Пароль"
              secureTextEntry
              autoCapitalize="none"
              textContentType="password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={formState.errors.password?.message}
            />
          )}
        />

        {requiresTotp ? (
          <Input
            testID="login-totp"
            label="Код 2FA"
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={6}
            value={totpCode}
            onChangeText={setTotpCode}
            helper="Для операторского входа введите 6-значный код"
          />
        ) : null}
      </View>

      {submitError ? (
        <Text
          testID="login-error"
          variant="bodySmall"
          color="error"
          accessibilityRole="alert"
          style={{ marginTop: theme.spacing[12] }}
        >
          {submitError}
        </Text>
      ) : null}

      <View style={{ marginTop: theme.spacing[24], gap: theme.spacing[12] }}>
        <Button
          testID="login-submit"
          label="Войти"
          fullWidth
          loading={isLoading}
          onPress={() => void onSubmit()}
        />
        <Button
          testID="login-forgot"
          label="Забыли пароль"
          variant="ghost"
          fullWidth
          onPress={() => navigation.navigate('ForgotPassword')}
        />
      </View>

      <View style={{ marginTop: theme.spacing[24] }}>
        <Text variant="label" color="textPrimary">
          Тестовые аккаунты
        </Text>
        <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
          Быстрая подстановка данных выбранной роли
        </Text>
        <FilterChips<DemoAccountKey>
          testID="login-demo"
          options={DEMO_OPTIONS}
          selected={[]}
          onToggle={fillDemo}
          style={{ marginTop: theme.spacing[12] }}
        />
      </View>

      <View style={{ marginTop: theme.spacing[24] }}>
        <Button
          testID="login-register"
          label="Нет аккаунта — зарегистрироваться"
          variant="secondary"
          fullWidth
          onPress={() => navigation.navigate('RegisterRole')}
        />
      </View>
    </AuthScaffold>
  );
}
