import type { OrgSubRole } from '@career-nav/shared-types';
import { staffInvitationSchema } from '@career-nav/shared-validation';
import { z } from 'zod';
import { apiClient } from './apiClient';
import { organizationSubRole } from './authRepository';

const memberSchema = z.object({
  id: z.string(),
  status: z.enum(['ACTIVE', 'INVITED', 'DEACTIVATED']),
  invitedAt: z.string().datetime({ offset: true }),
  subRoles: z.array(organizationSubRole),
  user: z.object({ id: z.string().optional(), fullName: z.string(), email: z.string() }),
});

export type OrgStaffMember = z.infer<typeof memberSchema>;

const invitePreviewSchema = z.object({
  organizationName: z.string(),
  shortName: z.string().optional(),
  recipientEmail: z.string().nullable().optional(),
  recipientName: z.string().nullable().optional(),
  subRoles: z.array(organizationSubRole),
  expiresAt: z.string().optional(),
});

export type OrgInvitePreview = z.infer<typeof invitePreviewSchema>;

export const orgStaffRepository = {
  list(orgId: string, signal: AbortSignal) {
    return apiClient.request(`/org/${encodeURIComponent(orgId)}/members`, z.array(memberSchema), {
      signal,
    });
  },
  invite(orgId: string, body: z.infer<typeof staffInvitationSchema>) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/members/invitations`,
      z.object({
        id: z.string().optional(),
        inviteToken: z.string(),
        createdAt: z.string().optional(),
      }),
      {
        method: 'POST',
        body,
      },
    );
  },
  changeRoles(orgId: string, memberId: string, subRoles: OrgSubRole[]) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberId)}/roles`,
      memberSchema,
      {
        method: 'PATCH',
        body: { subRoles },
      },
    );
  },
  deactivate(orgId: string, memberId: string) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberId)}`,
      z.object({ id: z.string() }),
      { method: 'DELETE' },
    );
  },
  preview(token: string) {
    return apiClient.request('/org/invites/preview', invitePreviewSchema, {
      method: 'POST',
      public: true,
      body: { token },
    });
  },
  accept(token: string) {
    return apiClient.request('/org/invites/accept', z.unknown(), {
      method: 'POST',
      body: { token },
    });
  },
  setActiveSubRole(orgId: string, activeSubRole: OrgSubRole) {
    return apiClient.request(
      `/org/${encodeURIComponent(orgId)}/me/active-role`,
      z.object({ activeSubRole: organizationSubRole }),
      {
        method: 'PATCH',
        body: { activeSubRole },
      },
    );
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
