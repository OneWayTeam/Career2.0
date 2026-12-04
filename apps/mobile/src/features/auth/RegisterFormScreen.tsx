import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller, useForm, type Control, type FieldValues, type Path } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { OrgSubRole } from '@career-nav/shared-types';
import {
  organizationRegisterSchema,
  parentRegisterSchema,
  studentRegisterSchema,
} from '@career-nav/shared-validation';
import { Button, Card, Checkbox, Input, Select, Text } from '@/components/ui';
import { ORG_SUB_ROLE_DESCRIPTIONS, ORG_SUB_ROLE_LABELS } from '@/localization';
import { normalizeError } from '@/services/api';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { AuthScaffold } from './AuthScaffold';
import { useAuthNavigation, useAuthRoute } from './authNavigation';
import type { RegisterableRole } from './RegisterRoleScreen';

export const GRADE_OPTIONS = [
  { value: '9 класс', label: '9 класс' },
  { value: '10 класс', label: '10 класс' },
  { value: '11 класс', label: '11 класс' },
  { value: '1 курс СПО', label: '1 курс СПО' },
  { value: '2 курс СПО', label: '2 курс СПО' },
  { value: '3 курс СПО', label: '3 курс СПО' },
] as const;

const extraStudentSchema = z.object({
  grade: z.string().min(1, 'Выберите класс или курс'),
  school: z
    .string()
    .trim()
    .min(2, 'Укажите школу или колледж')
    .max(120, 'Слишком длинное название'),
});

export const studentFormSchema = studentRegisterSchema.and(extraStudentSchema);
export const parentFormSchema = parentRegisterSchema;

const ORG_SUB_ROLE_VALUES = [
  'ORG_ADMIN',
  'METHODIST',
  'TEACHER_REVIEWER',
  'CURATOR',
  'ADMISSIONS_CAREER',
] as const satisfies readonly OrgSubRole[];

export const organizationFormSchema = organizationRegisterSchema.extend({
  subRole: z.enum(ORG_SUB_ROLE_VALUES, {
    errorMap: () => ({ message: 'Выберите вашу роль в организации' }),
  }),
  privacyAccepted: z.literal(true, {
    errorMap: () => ({ message: 'Необходимо согласие на обработку персональных данных' }),
  }),
});

type StudentFormValues = z.input<typeof studentFormSchema>;
type ParentFormValues = z.input<typeof parentFormSchema>;
type OrganizationFormValues = z.input<typeof organizationFormSchema>;

const ORG_SUB_ROLE_OPTIONS = ORG_SUB_ROLE_VALUES.map((value) => ({
  value,
  label: ORG_SUB_ROLE_LABELS[value],
  description: ORG_SUB_ROLE_DESCRIPTIONS[value],
}));

interface SharedFormProps {
  onFailure: (message: string | null) => void;
}

function StudentForm({ onFailure }: SharedFormProps): React.ReactElement {
  const { theme } = useTheme();
  const register = useAuthStore((state) => state.register);
  const updateUserProfile = useAuthStore((state) => state.updateUserProfile);
  const isLoading = useAuthStore((state) => state.isLoading);
  const { control, handleSubmit, watch, setValue, formState } = useForm<StudentFormValues>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      grade: '',
      school: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    onFailure(null);
    try {
      await register({
        role: 'STUDENT',
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        confirmPassword: values.confirmPassword,
        privacyAccepted: true,
      });
      await updateUserProfile({ gradeOrCourse: values.grade });
    } catch (caught) {
      onFailure(normalizeError(caught).message);
    }
  });

  const errors = formState.errors;

  return (
    <View style={{ gap: theme.spacing[16] }}>
      <Controller
        control={control}
        name="fullName"
        render={({ field }) => (
          <Input
            testID="register-fullName"
            label="Имя и фамилия"
            placeholder="Имя и фамилия"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.fullName?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Input
            testID="register-email"
            label="Электронная почта"
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
          />
        )}
      />
      <Select
        testID="register-grade"
        label="Класс или курс"
        placeholder="Выберите"
        options={GRADE_OPTIONS}
        value={watch('grade') || undefined}
        onChange={(value) => setValue('grade', value, { shouldValidate: true })}
        error={errors.grade?.message}
      />
      <Controller
        control={control}
        name="school"
        render={({ field }) => (
          <Input
            testID="register-school"
            label="Школа или колледж"
            placeholder="Лицей № 239"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.school?.message}
          />
        )}
      />
      <PasswordFields control={control} errors={errors} />
      <PrivacyCheckbox
        checked={watch('privacyAccepted') === true}
        onChange={(next) => setValue('privacyAccepted', next as true, { shouldValidate: true })}
        error={errors.privacyAccepted?.message}
      />
      <Button
        testID="register-submit"
        label="Создать аккаунт"
        fullWidth
        loading={isLoading}
        onPress={() => void onSubmit()}
      />
    </View>
  );
}

function ParentForm({ onFailure }: SharedFormProps): React.ReactElement {
  const { theme } = useTheme();
  const register = useAuthStore((state) => state.register);
  const isLoading = useAuthStore((state) => state.isLoading);
  const params = useAuthRoute('RegisterForm');
  const { control, handleSubmit, watch, setValue, formState } = useForm<ParentFormValues>({
    resolver: zodResolver(parentFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      childAccessCode: params?.accessCode ?? '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    onFailure(null);
    try {
      await register({
        role: 'PARENT',
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        confirmPassword: values.confirmPassword,
        childAccessCode: values.childAccessCode,
        privacyAccepted: true,
      });
    } catch (caught) {
      onFailure(normalizeError(caught).message);
    }
  });

  const errors = formState.errors;

  return (
    <View style={{ gap: theme.spacing[16] }}>
      <Controller
        control={control}
        name="fullName"
        render={({ field }) => (
          <Input
            testID="register-fullName"
            label="Имя и фамилия"
            placeholder="Имя и фамилия"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.fullName?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Input
            testID="register-email"
            label="Электронная почта"
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
          />
        )}
      />
      <PasswordFields control={control} errors={errors} />
      <Card variant="goal" padding={16}>
        <Text variant="label" color="textPrimary">
          Код доступа ребёнка
        </Text>
        <Text variant="caption" color="textSecondary" style={{ marginTop: theme.spacing[4] }}>
          Ребёнок создаёт код в разделе «Профиль» своего аккаунта. Код состоит из 6–8 латинских букв
          и цифр, например GUAP26, и действует ограниченное время.
        </Text>
        <Controller
          control={control}
          name="childAccessCode"
          render={({ field }) => (
            <Input
              testID="register-childAccessCode"
              placeholder="Код ребёнка"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
              value={field.value}
              onChangeText={(text) => field.onChange(text.toUpperCase())}
              onBlur={field.onBlur}
              error={errors.childAccessCode?.message}
              containerStyle={{ marginTop: theme.spacing[12] }}
            />
          )}
        />
      </Card>
      <PrivacyCheckbox
        checked={watch('privacyAccepted') === true}
        onChange={(next) => setValue('privacyAccepted', next as true, { shouldValidate: true })}
        error={errors.privacyAccepted?.message}
      />
      <Button
        testID="register-submit"
        label="Создать аккаунт"
        fullWidth
        loading={isLoading}
        onPress={() => void onSubmit()}
      />
    </View>
  );
}

function OrganizationForm({ onFailure }: SharedFormProps): React.ReactElement {
  const { theme } = useTheme();
  const register = useAuthStore((state) => state.register);
  const updateUserProfile = useAuthStore((state) => state.updateUserProfile);
  const isLoading = useAuthStore((state) => state.isLoading);
  const { control, handleSubmit, watch, setValue, formState } = useForm<OrganizationFormValues>({
    resolver: zodResolver(organizationFormSchema),
    defaultValues: {
      contactFullName: '',
      email: '',
      password: '',
      shortName: '',
      fullName: '',
      inn: '',
      city: 'Санкт-Петербург',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    onFailure(null);
    try {
      await register({
        role: 'ORGANIZATION',
        shortName: values.shortName,
        fullName: values.fullName,
        inn: values.inn,
        city: values.city,
        contactFullName: values.contactFullName,
        email: values.email,
        password: values.password,
      });
      await updateUserProfile({ activeOrgSubRole: values.subRole });
    } catch (caught) {
      onFailure(normalizeError(caught).message);
    }
  });

  const errors = formState.errors;

  return (
    <View style={{ gap: theme.spacing[16] }}>
      <Controller
        control={control}
        name="contactFullName"
        render={({ field }) => (
          <Input
            testID="register-fullName"
            label="Контактное лицо"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.contactFullName?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Input
            testID="register-email"
            label="Рабочая почта"
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Input
            testID="register-password"
            label="Пароль"
            placeholder="Пароль"
            secureTextEntry
            autoCapitalize="none"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            helper="Не менее 8 символов, буквы и цифры"
            error={errors.password?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="shortName"
        render={({ field }) => (
          <Input
            testID="register-orgName"
            label="Краткое название организации"
            placeholder="АО «Геоскан»"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.shortName?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="fullName"
        render={({ field }) => (
          <Input
            testID="register-orgFullName"
            label="Полное наименование"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.fullName?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="inn"
        render={({ field }) => (
          <Input
            testID="register-inn"
            label="ИНН"
            keyboardType="number-pad"
            maxLength={12}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.inn?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="city"
        render={({ field }) => (
          <Input
            testID="register-city"
            label="Город"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.city?.message}
          />
        )}
      />
      <Select
        testID="register-subRole"
        label="Ваша роль в организации"
        placeholder="Выберите"
        options={ORG_SUB_ROLE_OPTIONS}
        value={watch('subRole')}
        onChange={(value) => setValue('subRole', value, { shouldValidate: true })}
        error={errors.subRole?.message}
      />
      <PrivacyCheckbox
        checked={watch('privacyAccepted') === true}
        onChange={(next) => setValue('privacyAccepted', next as true, { shouldValidate: true })}
        error={errors.privacyAccepted?.message}
      />
      <Button
        testID="register-submit"
        label="Отправить заявку"
        fullWidth
        loading={isLoading}
        onPress={() => void onSubmit()}
      />
    </View>
  );
}

interface PasswordFieldsProps<
  T extends FieldValues & { password: string; confirmPassword: string },
> {
  control: Control<T>;
  errors: Partial<Record<'password' | 'confirmPassword', { message?: string }>>;
}

function PasswordFields<T extends FieldValues & { password: string; confirmPassword: string }>({
  control,
  errors,
}: PasswordFieldsProps<T>): React.ReactElement {
  return (
    <>
      <Controller
        control={control}
        name={'password' as Path<T>}
        render={({ field }) => (
          <Input
            testID="register-password"
            label="Пароль"
            placeholder="Пароль"
            secureTextEntry
            autoCapitalize="none"
            value={typeof field.value === 'string' ? field.value : ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            helper="Не менее 8 символов, буквы и цифры"
            error={errors.password?.message}
          />
        )}
      />
      <Controller
        control={control}
        name={'confirmPassword' as Path<T>}
        render={({ field }) => (
          <Input
            testID="register-confirmPassword"
            label="Повторите пароль"
            placeholder="Пароль"
            secureTextEntry
            autoCapitalize="none"
            value={typeof field.value === 'string' ? field.value : ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.confirmPassword?.message}
          />
        )}
      />
    </>
  );
}

interface PrivacyCheckboxProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  error?: string;
}

function PrivacyCheckbox({ checked, onChange, error }: PrivacyCheckboxProps): React.ReactElement {
  return (
    <Checkbox
      testID="register-privacy"
      checked={checked}
      onChange={onChange}
      label="Согласен на обработку персональных данных"
      description="Политика конфиденциальности ГУАП, 152-ФЗ"
      error={error}
    />
  );
}

const ROLE_TITLES = {
  STUDENT: 'Регистрация ученика',
  PARENT: 'Регистрация родителя',
  ORGANIZATION: 'Регистрация организации',
} as const;

export interface RegisterFormScreenProps {
  roleOverride?: RegisterableRole;
}

export function RegisterFormScreen({
  roleOverride,
}: RegisterFormScreenProps = {}): React.ReactElement {
  const { theme } = useTheme();
  const navigation = useAuthNavigation();
  const params = useAuthRoute('RegisterForm');
  const role: RegisterableRole = roleOverride ?? params?.role ?? 'STUDENT';
  const [failure, setFailure] = useState<string | null>(null);

  return (
    <AuthScaffold
      testID="register-form-screen"
      title={ROLE_TITLES[role]}
      subtitle={
        role === 'PARENT'
          ? 'Свяжите аккаунт с профилем ребёнка по коду доступа'
          : role === 'ORGANIZATION'
            ? 'Заявку проверит модератор платформы'
            : 'Данные нужны для персонального маршрута'
      }
      onBack={() => navigation.goBack()}
    >
      {role === 'STUDENT' ? <StudentForm onFailure={setFailure} /> : null}
      {role === 'PARENT' ? <ParentForm onFailure={setFailure} /> : null}
      {role === 'ORGANIZATION' ? <OrganizationForm onFailure={setFailure} /> : null}

      {failure ? (
        <Text
          testID="register-error"
          variant="bodySmall"
          color="error"
          accessibilityRole="alert"
          style={{ marginTop: theme.spacing[12] }}
        >
          {failure}
        </Text>
      ) : null}
    </AuthScaffold>
  );
}
