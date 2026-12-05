import { z } from 'zod';
import { childAccessCodeSchema, ISO_DATE_REGEX } from './auth';

export const educationStageSchema = z.enum(['SCHOOL', 'SPO', 'VO']);

export const onboardingSchema = z.object({
  birthDate: z
    .string()
    .regex(ISO_DATE_REGEX, 'Укажите дату рождения в формате ГГГГ-ММ-ДД')
    .refine((value) => {
      const parsed = Date.parse(value);
      return !Number.isNaN(parsed) && parsed < Date.now();
    }, 'Дата рождения должна быть в прошлом'),
  educationStage: educationStageSchema,
  gradeOrCourse: z.string().trim().min(1, 'Укажите класс или курс').max(40),
  city: z.string().trim().min(2, 'Укажите город').max(100),
  region: z.string().trim().min(2, 'Укажите регион').max(100),
  gpaOrExamScore: z
    .number({ invalid_type_error: 'Введите средний балл аттестата (2.00–5.00)' })
    .min(2.0, 'Средний балл не может быть ниже 2.00')
    .max(5.0, 'Максимальный средний балл аттестата — 5.00'),
  interests: z
    .array(z.string().trim().min(1))
    .min(1, 'Выберите хотя бы одно направление интересов')
    .max(10, 'Можно выбрать не более 10 интересов'),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Введите имя и фамилию').max(120).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s()-]{10,18}$/, 'Некорректный формат телефона')
    .optional(),
  city: z.string().trim().min(2, 'Укажите город').max(100).optional(),
  region: z.string().trim().min(2, 'Укажите регион').max(100).optional(),
  gradeOrCourse: z.string().trim().min(1).max(40).optional(),
  gpaOrExamScore: z
    .number({ invalid_type_error: 'Введите средний балл аттестата (2.00–5.00)' })
    .min(2.0, 'Средний балл не может быть ниже 2.00')
    .max(5.0, 'Максимальный средний балл аттестата — 5.00')
    .optional(),
  interests: z.array(z.string().trim().min(1)).max(10).optional(),
});

export const admissionCalculatorSchema = z.object({
  specialtyId: z.string().trim().min(1, 'Выберите специальность'),
  certificateGpa: z
    .number({ invalid_type_error: 'Введите средний балл аттестата от 3.00 до 5.00' })
    .min(3.0, 'Минимальный средний балл аттестата — 3.00')
    .max(5.0, 'Максимальный средний балл аттестата — 5.00'),
  baseGrade: z.union([z.literal(9), z.literal(11)]).default(9),
  honorsCertificate: z.boolean().default(false),
});

export const assignmentSubmissionSchema = z
  .object({
    textAnswer: z
      .string()
      .trim()
      .max(10000, 'Ответ не должен превышать 10 000 символов')
      .optional(),
    attachmentUrls: z
      .array(z.string().url('Некорректная ссылка на файл'))
      .max(5, 'Можно прикрепить не более 5 файлов')
      .default([]),
  })
  .refine(
    (data) =>
      Boolean(data.textAnswer && data.textAnswer.length > 0) || data.attachmentUrls.length > 0,
    {
      message: 'Добавьте текстовый ответ или прикрепите хотя бы один файл',
      path: ['textAnswer'],
    },
  );

export const appealSubmissionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(15, 'Опишите причину апелляции подробнее (минимум 15 символов)')
    .max(2000, 'Слишком длинное описание апелляции'),
});

export const consentToggleSchema = z.object({
  consentId: z.string().trim().min(1, 'Не указан идентификатор согласия'),
  accepted: z.boolean(),
  withdrawalReason: z.string().trim().max(500).optional(),
});

export const linkChildByCodeSchema = z.object({
  childAccessCode: childAccessCodeSchema,
});

export const orgReviewSchema = z
  .object({
    submissionId: z.string().trim().min(1),
    decision: z.enum(['ACCEPTED', 'REVISION_REQUIRED']),
    rubricScores: z
      .array(
        z.object({
          criterionId: z.string().trim().min(1),
          score: z.number().min(0, 'Балл не может быть отрицательным'),
          comment: z.string().trim().max(1000).default(''),
        }),
      )
      .min(1, 'Оцените критерии рубрики'),
    feedbackComment: z.string().trim().max(3000, 'Комментарий слишком длинный'),
  })
  .refine(
    (data) => data.decision !== 'REVISION_REQUIRED' || data.feedbackComment.trim().length >= 10,
    {
      path: ['feedbackComment'],
      message: 'При возврате на доработку укажите комментарий (минимум 10 символов)',
    },
  );

export const aiPromptSchema = z.object({
  threadId: z.string().trim().min(1).optional(),
  prompt: z
    .string()
    .trim()
    .min(2, 'Введите вопрос для ИИ-навигатора «Нави»')
    .max(2000, 'Запрос не должен превышать 2 000 символов'),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type AdmissionCalculatorInput = z.infer<typeof admissionCalculatorSchema>;
export type AssignmentSubmissionInput = z.infer<typeof assignmentSubmissionSchema>;
export type AppealSubmissionInput = z.infer<typeof appealSubmissionSchema>;
export type ConsentToggleInput = z.infer<typeof consentToggleSchema>;
export type LinkChildByCodeInput = z.infer<typeof linkChildByCodeSchema>;
export type OrgReviewInput = z.infer<typeof orgReviewSchema>;
export type AiPromptInput = z.infer<typeof aiPromptSchema>;
