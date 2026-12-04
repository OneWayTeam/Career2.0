import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  OrgMembershipGuard,
  OrgSubRoles,
  Public,
  RequestWithUser,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import {
  AdmissionChanceQueryDto,
  admissionChanceQuerySchema,
  ConfirmEnrollmentDto,
  confirmEnrollmentSchema,
} from './admission.dto';
import { AdmissionService } from './admission.service';

@Controller()
export class AdmissionController {
  constructor(private readonly admissionService: AdmissionService) {}

  @Public()
  @Get('specialties/:code/admission-chance')
  async getAdmissionChance(
    @Param('code') code: string,
    @Query(new ZodValidationPipe(admissionChanceQuerySchema)) query: AdmissionChanceQueryDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    const actor = req.user ? { id: req.user.id, role: req.user.role } : null;
    return this.admissionService.calculateAdmissionChance(code, query, actor, {
      ipAddress,
      correlationId: req.correlationId ?? null,
    });
  }

  @Post('org/:orgId/admissions/confirm')
  @UseGuards(RolesGuard, OrgMembershipGuard)
  @Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
  @OrgSubRoles('ADMISSIONS_CAREER', 'ORG_ADMIN')
  async confirmEnrollment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body(new ZodValidationPipe(confirmEnrollmentSchema)) dto: ConfirmEnrollmentDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    return this.admissionService.confirmEnrollment(orgId, user.id, user.role, dto, {
      ipAddress,
      correlationId: req.correlationId ?? null,
    });
  }
}
