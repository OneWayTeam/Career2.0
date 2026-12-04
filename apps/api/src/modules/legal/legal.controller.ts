import { Controller, Get, Query } from '@nestjs/common';
import type { LegalDocType } from '@prisma/client';
import { z } from 'zod';
import { Public, ZodValidationPipe } from '../../common';
import { LegalService } from './legal.service';

const legalQuerySchema = z.object({
  type: z
    .enum(['PRIVACY_POLICY', 'TERMS_OF_USE', 'MINOR_DATA_CONSENT', 'AI_PROCESSING_NOTICE'])
    .optional(),
});

type LegalQueryDto = z.infer<typeof legalQuerySchema>;

@Controller('legal')
export class LegalController {
  constructor(private readonly legalService: LegalService) {}

  @Public()
  @Get('documents')
  async getActiveDocuments(@Query(new ZodValidationPipe(legalQuerySchema)) query: LegalQueryDto) {
    return this.legalService.listActiveDocuments(query.type as LegalDocType | undefined);
  }
}
