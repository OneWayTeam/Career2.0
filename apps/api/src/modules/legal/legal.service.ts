import { Injectable } from '@nestjs/common';
import type { LegalDocType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class LegalService {
  constructor(private readonly prisma: PrismaService) {}

  async listActiveDocuments(type?: LegalDocType) {
    return this.prisma.legalDocument.findMany({
      where: {
        isCurrent: true,
        ...(type ? { type } : {}),
      },
      orderBy: [{ type: 'asc' }, { effectiveFrom: 'desc' }],
      select: {
        id: true,
        type: true,
        version: true,
        title: true,
        contentMarkdown: true,
        effectiveFrom: true,
        isCurrent: true,
        createdAt: true,
      },
    });
  }
}
