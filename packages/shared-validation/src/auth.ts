import { z } from 'zod';

export const CHILD_ACCESS_CODE_REGEX = /^[A-Z0-9]{6,8}$/;
export const INN_REGEX = /^(\d{10}|\d{12})$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const TOTP_CODE_REGEX = /^\d{6}$/;

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Введите электронную почту')
  .email('Некорректный формат электронной почты');

export const passwordSchema = z
  .string()
  .min(8, 'Пароль должен содержать не менее 8 символов')
  .max(128, 'Пароль слишком длинный')
  .regex(/[A-Za-zА-Яа-я]/, 'Пароль должен содержать хотя бы одну букву')
  .regex(/\d/, 'Пароль должен содержать хотя бы одну цифру');

export const childAccessCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(CHILD_ACCESS_CODE_REGEX, 'Код доступа должен содержать от 6 до 8 латинских букв и цифр');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Введите пароль'),
});

export const operatorLoginSchema = loginSchema.extend({
  totpCode: z.string().trim().regex(TOTP_CODE_REGEX, 'Введите 6-значный код 2FA'),
});

export const studentRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Введите имя и фамилию').max(120, 'Слишком длинное имя'),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Подтвердите пароль'),
    privacyAccepted: z.literal(true, {
      errorMap: () => ({ message: 'Необходимо согласие на обработку персональных данных' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Пароли не совпадают',
  });

export const parentRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Введите имя и фамилию').max(120, 'Слишком длинное имя'),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Подтвердите пароль'),
    childAccessCode: childAccessCodeSchema,
    privacyAccepted: z.literal(true, {
      errorMap: () => ({ message: 'Необходимо согласие на обработку персональных данных' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Пароли не совпадают',
  });

export const organizationRegisterSchema = z.object({
  shortName: z.string().trim().min(2, 'Введите краткое название организации').max(80),
  fullName: z.string().trim().min(5, 'Введите полное наименование организации').max(250),
  inn: z.string().trim().regex(INN_REGEX, 'ИНН должен содержать 10 или 12 цифр'),
  city: z.string().trim().min(2, 'Укажите город').max(100),
  contactFullName: z.string().trim().min(2, 'Введите ФИО представителя').max(120),
  email: emailSchema,
  password: passwordSchema,
  authorityDocumentUrl: z.string().url('Укажите корректную ссылку на документ').optional(),
});

export const passwordRecoverySchema = z.object({
  email: emailSchema,
});

export const passwordResetConfirmSchema = z
  .object({
    token: z.string().trim().min(1, 'Недействительная ссылка восстановления'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Подтвердите новый пароль'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Пароли не совпадают',
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type OperatorLoginInput = z.infer<typeof operatorLoginSchema>;
export type StudentRegisterInput = z.infer<typeof studentRegisterSchema>;
export type ParentRegisterInput = z.infer<typeof parentRegisterSchema>;
export type OrganizationRegisterInput = z.infer<typeof organizationRegisterSchema>;
export type PasswordRecoveryInput = z.infer<typeof passwordRecoverySchema>;
export type PasswordResetConfirmInput = z.infer<typeof passwordResetConfirmSchema>;

export const staffSubRolesSchema = z
  .array(z.enum(['ORG_ADMIN', 'METHODIST', 'TEACHER_REVIEWER', 'CURATOR', 'ADMISSIONS_CAREER']))
  .min(1, 'Выберите хотя бы одну подроль')
  .max(5);

export const staffInvitationSchema = z.object({
  fullName: z.string().trim().min(2, 'Введите имя и фамилию').max(160),
  email: emailSchema.max(255).toLowerCase(),
  subRoles: staffSubRolesSchema,
});

export const invitedStaffRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Введите имя и фамилию').max(160),
    email: emailSchema.max(255).toLowerCase(),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Подтвердите пароль'),
    privacyAccepted: z.literal(true, {
      errorMap: () => ({ message: 'Необходимо согласие на обработку персональных данных' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Пароли не совпадают',
  });

export type InvitedStaffRegisterInput = z.infer<typeof invitedStaffRegisterSchema>;
