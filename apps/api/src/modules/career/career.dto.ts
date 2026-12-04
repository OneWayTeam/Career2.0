import { z } from 'zod';

export const listVacanciesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  city: z.string().trim().max(120).optional(),
  format: z.enum(['OFFICE', 'HYBRID', 'REMOTE']).optional(),
  employmentType: z.enum(['INTERNSHIP', 'PART_TIME', 'FULL_TIME']).optional(),
  specialtyCode: z.string().trim().max(24).optional(),
  search: z.string().trim().max(120).optional(),
});

export type ListVacanciesQueryDto = z.infer<typeof listVacanciesQuerySchema>;
