import { z } from 'zod';
import { apiClient } from './apiClient';

const specialty = z.object({ id: z.string(), title: z.string() });
const group = z.object({
  id: z.string().uuid(),
  name: z.string(),
  inviteCode: z.string().optional(),
  studentsCount: z.number().optional(),
  averageProgress: z.number().optional(),
});
const note = z.object({ id: z.string().uuid(), content: z.string() });
const student = z.object({
  studentId: z.string().uuid(),
  fullName: z.string().nullable(),
  email: z.string(),
  educationStage: z.string(),
  roadmapCompletionPercent: z.number().optional(),
  hasCompletedDiagnostics: z.boolean().optional(),
  hasApplied: z.boolean().optional(),
  goalSpecialty: specialty.nullable().optional(),
  trials: z.array(
    z.object({
      id: z.string().uuid(),
      title: z.string(),
      status: z.enum(['IN_PROGRESS', 'COMPLETED']),
    }),
  ),
  specialties: z.array(specialty),
  lastActivityAt: z.string().datetime({ offset: true }).nullable(),
  curatorNote: note.nullable(),
});

export type SchoolGroup = z.infer<typeof group>;
export type GroupStudent = z.infer<typeof student>;

const root = (orgId: string) => `/org/${encodeURIComponent(orgId)}`;
const groups = (orgId: string) => `${root(orgId)}/groups`;

export const orgGroupsRepository = {
  list: (orgId: string, signal: AbortSignal) =>
    apiClient.request(groups(orgId), z.array(group), { signal }),
  save: (orgId: string, name: string, groupId?: string) =>
    apiClient.request(
      groupId ? `${groups(orgId)}/${encodeURIComponent(groupId)}` : groups(orgId),
      group,
      {
        method: groupId ? 'PATCH' : 'POST',
        body: { name },
      },
    ),
  regenerateInviteCode: (orgId: string, groupId: string) =>
    apiClient.request(`${groups(orgId)}/${encodeURIComponent(groupId)}/invite-code`, group, {
      method: 'POST',
    }),
  remove: (orgId: string, groupId: string) =>
    apiClient.request(
      `${groups(orgId)}/${encodeURIComponent(groupId)}`,
      z.object({ id: z.string().uuid(), deleted: z.literal(true) }),
      { method: 'DELETE' },
    ),
  students: (orgId: string, groupId: string, signal: AbortSignal) =>
    apiClient.request(
      `${groups(orgId)}/${encodeURIComponent(groupId)}/students`,
      z.object({ students: z.array(student) }),
      { signal },
    ),
  saveNote: (orgId: string, groupId: string, studentId: string, content: string, noteId?: string) =>
    apiClient.request(
      `${root(orgId)}/students/${encodeURIComponent(studentId)}/${noteId ? 'note' : 'notes'}`,
      note,
      {
        method: noteId ? 'PATCH' : 'POST',
        body: { groupId, content, ...(noteId ? { noteId } : {}) },
      },
    ),
};
