import { Injectable } from '@nestjs/common';
import type { AuditSeverity, Prisma, UserRole } from '@prisma/client';
import { sha256Hash } from '../../common';
import { PrismaService } from '../../database/prisma.service';

export interface AuditLogInput {
  actorUserId?: string | null;
  actorRole?: UserRole | null;
  action: string;
  entityType: string;
  entityId: string;
  organizationId?: string | null;
  severity?: AuditSeverity;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  correlationId?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(
    input: AuditLogInput,
    db: Pick<Prisma.TransactionClient, 'auditLog'> = this.prisma,
  ): Promise<void> {
    await db.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        actorRole: input.actorRole ?? null,
        organizationId: input.organizationId ?? null,
        action: input.action,
        targetType: input.entityType,
        targetId: input.entityId,
        severity: input.severity ?? 'INFO',
        ipHash: input.ipAddress ? sha256Hash(input.ipAddress) : null,
        correlationId: input.correlationId ?? null,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }
}
