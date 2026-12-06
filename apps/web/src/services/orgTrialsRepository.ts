import { z } from 'zod';
import { apiClient } from './apiClient';

const specialty = z.object({ id: z.string(), code: z.string(), title: z.string() });
const status = z.enum(['DRAFT', 'REVIEW', 'PUBLISHED', 'ARCHIVED']);
const format = z.enum(['ONLINE', 'OFFLINE']);
const level = z.enum(['SCHOOL_9', 'SCHOOL_10_11', 'COLLEGE', 'UNIVERSITY', 'GRADUATE']);
const trial = z.object({
  id: z.string(),
  title: z.string(),
  shortDescription: z.string(),
  status,
  deliveryFormat: format,
  level,
  durationHours: z.number(),
  updatedAt: z.string().datetime({ offset: true }),
  isProTrial: z.boolean(),
  specialties: z.array(specialty),
  _count: z.object({ lessons: z.number().int().nonnegative() }),
});

export type OrgTrial = z.infer<typeof trial>;
export const trialFormSchema = z.object({
  title: z.string().trim().min(3, 'Введите название от трёх символов').max(255),
  shortDescription: z.string().trim().min(10, 'Введите описание от десяти символов').max(4000),
  level,
  deliveryFormat: format,
  durationHours: z.number().min(0.5, 'Укажите длительность от 0,5 часа').max(500),
  specialtyIds: z.array(z.string()).min(1, 'Выберите специальность СПО').max(20),
});

export type TrialForm = z.infer<typeof trialFormSchema>;

function path(orgId: string) {
  return `/org/${encodeURIComponent(orgId)}/courses`;
}

export const orgTrialsRepository = {
  async list(orgId: string, signal: AbortSignal) {
    const rows = await apiClient.request(path(orgId), z.array(trial), { signal });
    return rows.filter(({ isProTrial }) => isProTrial);
  },
  specialties(orgId: string, signal: AbortSignal) {
    return apiClient.request('/specialties', z.array(specialty), {
      query: { organizationId: orgId, level: 'SPO', limit: 100 },
      signal,
    });
  },
  save(orgId: string, values: TrialForm, id?: string) {
    return apiClient.request(
      id ? `${path(orgId)}/${encodeURIComponent(id)}` : path(orgId),
      z.object({
        id: z.string(),
        status,
        updatedAt: z.string(),
      }),
      { method: id ? 'PATCH' : 'POST', body: { ...values, isProTrial: true } },
    );
  },
  publish(orgId: string, id: string, published: boolean) {
    return apiClient.request(
      `${path(orgId)}/${encodeURIComponent(id)}/${published ? 'publish' : 'unpublish'}`,
      z.object({ id: z.string(), status: z.enum(['DRAFT', 'PUBLISHED']), updatedAt: z.string() }),
      { method: 'POST' },
    );
  },
};

export const trialSpecialtyCatalog = [
  { code: '09.02.07', title: 'Информационные системы и программирование' },
  {
    code: '10.02.05',
    title: 'Обеспечение информационной безопасности автоматизированных систем',
  },
  { code: '09.02.06', title: 'Сетевое и системное администрирование' },
  {
    code: '11.02.16',
    title: 'Монтаж, техническое обслуживание и ремонт электронных приборов и устройств',
  },
  { code: '15.02.10', title: 'Мехатроника и робототехника' },
  { code: '27.02.07', title: 'Управление качеством продукции и систем' },
];

export const demoSpecialties = trialSpecialtyCatalog.map((item) => ({
  ...item,
  id: `demo-${item.code}`,
}));

export const demoTrials: OrgTrial[] = [
  {
    id: 'demo-online',
    title: 'Интерфейс учебной лаборатории',
    shortDescription: 'Спроектируйте интерфейс лабораторного стенда.',
    status: 'DRAFT',
    deliveryFormat: 'ONLINE',
    level: 'SCHOOL_9',
    durationHours: 3,
    updatedAt: '2026-09-10T10:00:00Z',
    isProTrial: true,
    specialties: demoSpecialties.slice(0, 1),
    _count: { lessons: 2 },
  },
  {
    id: 'demo-offline',
    title: 'Контроль качества на производстве',
    shortDescription: 'Разберите практический кейс по контролю качества.',
    status: 'PUBLISHED',
    deliveryFormat: 'OFFLINE',
    level: 'SCHOOL_10_11',
    durationHours: 4,
    updatedAt: '2026-09-12T10:00:00Z',
    isProTrial: true,
    specialties: demoSpecialties.slice(-1),
    _count: { lessons: 3 },
  },
];
