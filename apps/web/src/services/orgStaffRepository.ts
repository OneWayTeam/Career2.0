import { z } from 'zod';
import { apiClient } from './apiClient';
import { organizationSubRole } from './authRepository';

const memberSchema = z.object({
  id: z.string(),
  status: z.enum(['ACTIVE', 'INVITED', 'DEACTIVATED']),
  invitedAt: z.string().datetime({ offset: true }),
  subRoles: z.array(organizationSubRole),
  user: z.object({ fullName: z.string(), email: z.string() }),
});

export type OrgStaffMember = z.infer<typeof memberSchema>;

export const orgStaffRepository = {
  list(orgId: string, signal: AbortSignal) {
    return apiClient.request(`/org/${encodeURIComponent(orgId)}/members`, z.array(memberSchema), {
      signal,
    });
  },
};

export const demoStaff: OrgStaffMember[] = [
  {
    id: 'demo-1',
    user: { fullName: 'Марина Волкова', email: 'marina@example.test' },
    subRoles: ['ORG_ADMIN'],
    status: 'ACTIVE',
    invitedAt: '2026-09-01T10:00:00Z',
  },
  {
    id: 'demo-2',
    user: { fullName: 'Дмитрий Орлов', email: 'dmitry@example.test' },
    subRoles: ['METHODIST', 'TEACHER_REVIEWER'],
    status: 'ACTIVE',
    invitedAt: '2026-09-02T10:00:00Z',
  },
  {
    id: 'demo-3',
    user: { fullName: 'Ольга Соколова', email: 'olga@example.test' },
    subRoles: ['CURATOR'],
    status: 'INVITED',
    invitedAt: '2026-09-03T10:00:00Z',
  },
  {
    id: 'demo-4',
    user: { fullName: 'Ирина Белова', email: 'irina@example.test' },
    subRoles: ['ADMISSIONS_CAREER'],
    status: 'DEACTIVATED',
    invitedAt: '2026-09-04T10:00:00Z',
  },
];
