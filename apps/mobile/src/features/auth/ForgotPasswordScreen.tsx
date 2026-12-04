import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck, RefreshCw } from 'lucide-react-native';
import { passwordRecoverySchema, type PasswordRecoveryInput } from '@career-nav/shared-validation';
import { Button, Card, Input, Text } from '@/components/ui';
import { normalizeError, repositories } from '@/services/api';
import { useTheme } from '@/theme';
import { AuthScaffold } from './AuthScaffold';
import { useAuthNavigation, useAuthRoute } from './authNavigation';

export function ForgotPasswordScreen(): React.ReactElement {
  const { theme } = useTheme();
  const navigation = useAuthNavigation();
  const params = useAuthRoute('ForgotPassword');
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCount, setResendCount] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useForm<PasswordRecoveryInput>({
    resolver: zodResolver(passwordRecoverySchema),
    defaultValues: {
      email: params?.email ?? '',
    },
  });

  const sendRecoveryRequest = async (email: string, isResend: boolean): Promise<void> => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await repositories.auth.requestPasswordReset(email);
      setSentToEmail(email.trim().toLowerCase());
      if (isResend) {
        setResendCount((prev) => prev + 1);
      }
    } catch (caught) {
      setSubmitError(normalizeError(caught).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    await sendRecoveryRequest(values.email, false);
  });

  return (
    <AuthScaffold
      testID="forgot-password-screen"
      title="Восстановление доступа"
      subtitle="Отправим ссылку для сброса пароля на вашу электронную почту"
      onBack={() => navigation.goBack()}
    >
      {sentToEmail ? (
        <View style={{ gap: theme.spacing[16] }} testID="forgot-password-success">
          <Card variant="goal" padding={20}>
            <View style={[styles.iconCircle, { backgroundColor: theme.colors.successBg }]}>
              <MailCheck size={24} color={theme.colors.success} strokeWidth={1.75} />
            </View>
            <Text variant="title" color="textPrimary" style={{ marginTop: theme.spacing[12] }}>
              Письмо отправлено
            </Text>
            <Text variant="bodySmall" color="textSecondary" style={{ marginTop: theme.spacing[8] }}>
              Инструкция по смене пароля направлена на адрес {sentToEmail}. Проверьте папку
              «Входящие» и «Спам».
            </Text>
            {resendCount > 0 ? (
              <Text
                variant="caption"
                color="success"
                tabular
                style={{ marginTop: theme.spacing[8] }}
                testID="forgot-password-resend-status"
              >
                Повторно отправлено: {resendCount}
              </Text>
            ) : null}
          </Card>

          {submitError ? (
            <Text variant="bodySmall" color="error" accessibilityRole="alert">
              {submitError}
            </Text>
          ) : null}

          <Button
            testID="forgot-password-resend"
            label="Отправить письмо повторно"
            variant="secondary"
            fullWidth
            loading={isSubmitting}
            leftIcon={<RefreshCw size={16} color={theme.colors.textPrimary} strokeWidth={1.75} />}
            onPress={() => void sendRecoveryRequest(sentToEmail, true)}
          />
          <Button
            testID="forgot-password-back-login"
            label="Вернуться ко входу"
            variant="primary"
            fullWidth
            onPress={() => navigation.navigate('Login', { prefillEmail: sentToEmail })}
          />
        </View>
      ) : (
        <View style={{ gap: theme.spacing[16] }}>
          <Controller
            control={control}
            name="email"
            render={({ field }) => (
              <Input
                testID="forgot-password-email"
                label="Электронная почта"
                placeholder="name@guap.ru"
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

          {submitError ? (
            <Text
              testID="forgot-password-error"
              variant="bodySmall"
              color="error"
              accessibilityRole="alert"
            >
              {submitError}
            </Text>
          ) : null}

          <Button
            testID="forgot-password-submit"
            label="Отправить ссылку"
            fullWidth
            loading={isSubmitting}
            onPress={() => void onSubmit()}
          />
          <Button
            testID="forgot-password-cancel"
            label="Вернуться ко входу"
            variant="ghost"
            fullWidth
            onPress={() => navigation.navigate('Login')}
          />
        </View>
      )}
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
