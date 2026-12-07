import { profileUpdateSchema } from '@career-nav/shared-validation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  normalizeCertificateGpa,
  parseStrictCertificateGpa,
  type StudentProfileFull,
  type UpdateStudentProfilePayload,
} from '@/services/studentRepository';
import { Button, Input, Modal } from '@/ui';
import './student.css';

const editProfileFormSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Введите имя и фамилию')
      .max(120, 'Имя не должно превышать 120 символов'),
    phone: z
      .string()
      .trim()
      .refine((value) => value.length === 0 || /^\+?[0-9\s()-]{10,18}$/.test(value), {
        message: 'Некорректный формат телефона',
      }),
    city: z.string().trim().min(2, 'Укажите город').max(100, 'Слишком длинное название города'),
    gradeOrCourse: z
      .string()
      .trim()
      .min(1, 'Укажите класс или курс')
      .max(40, 'Максимум 40 символов'),
    gpaText: z
      .string()
      .trim()
      .min(1, 'Введите средний балл аттестата от 3.00 до 5.00')
      .refine((value) => parseStrictCertificateGpa(value) !== null, {
        message: 'Введите средний балл аттестата от 3.00 до 5.00',
      }),
  })
  .superRefine((values, ctx) => {
    const parsedGpa = parseStrictCertificateGpa(values.gpaText);
    const sharedCheck = profileUpdateSchema.safeParse({
      fullName: values.fullName,
      phone: values.phone || undefined,
      city: values.city,
      gradeOrCourse: values.gradeOrCourse,
      gpaOrExamScore: parsedGpa ?? undefined,
    });
    if (!sharedCheck.success) {
      for (const issue of sharedCheck.error.issues) {
        const field = issue.path[0];
        if (
          field === 'fullName' ||
          field === 'phone' ||
          field === 'city' ||
          field === 'gradeOrCourse'
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message: issue.message,
          });
        }
      }
    }
  });

type EditProfileFormValues = z.infer<typeof editProfileFormSchema>;

interface ProfileEditModalProps {
  open: boolean;
  data: StudentProfileFull;
  onClose: () => void;
  onSave: (payload: UpdateStudentProfilePayload) => Promise<void>;
}

function buildDefaults(data: StudentProfileFull): EditProfileFormValues {
  return {
    fullName: data.user.fullName,
    phone: data.user.phone ?? '',
    city: data.profile.city ?? 'Санкт-Петербург',
    gradeOrCourse: data.profile.gradeOrCourse ?? '9 класс',
    gpaText: normalizeCertificateGpa(data.profile.gpaOrExamScore).toFixed(2),
  };
}

export function ProfileEditModal({ open, data, onClose, onSave }: ProfileEditModalProps) {
  const formId = useId();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EditProfileFormValues>({
    resolver: zodResolver(editProfileFormSchema),
    defaultValues: buildDefaults(data),
  });

  useEffect(() => {
    if (open) {
      reset(buildDefaults(data));
    }
  }, [data, open, reset]);

  const submitForm = handleSubmit(async (values) => {
    const parsedGpa = parseStrictCertificateGpa(values.gpaText);
    if (parsedGpa === null) return;

    await onSave({
      fullName: values.fullName.trim(),
      phone: values.phone.trim() || undefined,
      city: values.city.trim(),
      gradeOrCourse: values.gradeOrCourse.trim(),
      gpaOrExamScore: parsedGpa,
    });
  });

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      title="Редактирование профиля"
      footer={
        <div className="student-modal-footer-actions">
          <Button variant="secondary" disabled={isSubmitting} onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" form={formId} disabled={isSubmitting}>
            {isSubmitting ? 'Сохранение…' : 'Сохранить'}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="student-edit-modal-scroll"
        noValidate
        onSubmit={(event) => void submitForm(event)}
      >
        <p className="student-modal-copy">
          Обновите контактные и учебные данные. Средний балл аттестата сразу обновится в профиле,
          дашборде и калькуляторе СПО.
        </p>

        <Input
          label="Имя и фамилия"
          placeholder="Артём Соколов"
          autoComplete="name"
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <Input
          label="Телефон"
          type="tel"
          placeholder="+7 (921) 555-26-09"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />

        <Input
          label="Город"
          placeholder="Санкт-Петербург"
          autoComplete="address-level2"
          error={errors.city?.message}
          {...register('city')}
        />

        <Input
          label="Класс"
          placeholder="9 класс"
          error={errors.gradeOrCourse?.message}
          {...register('gradeOrCourse')}
        />

        <Input
          label="Средний балл аттестата (3.00–5.00)"
          inputMode="decimal"
          placeholder="4.75 или 4,75"
          hint="Укажите значение от 3.00 до 5.00 с точностью до двух знаков"
          error={errors.gpaText?.message}
          {...register('gpaText')}
        />
      </form>
    </Modal>
  );
}
