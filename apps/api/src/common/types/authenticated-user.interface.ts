import type { OrgSubRole, UserRole } from '@prisma/client';

export interface AuthenticatedUserMembership {
  organizationId: string;
  subRole: OrgSubRole;
  status: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  sessionId: string;
  memberships?: AuthenticatedUserMembership[];
}

export interface RequestWithUser {
  user?: AuthenticatedUser;
  correlationId?: string;
  headers: Record<string, string | string[] | undefined>;
  params?: Record<string, string | undefined>;
  ip?: string;
  socket?: { remoteAddress?: string };
}
