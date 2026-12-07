import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
  ListApplicationsDto,
  listApplicationsSchema,
  UpdateApplicationDto,
  updateApplicationSchema,
  ListOrgAdmissionsQueryDto,
  listOrgAdmissionsQuerySchema,
  SubmitEnrollmentDto,
  submitEnrollmentSchema,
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

  @Post('admission/enrollment')
  @UseGuards(RolesGuard)
  @Roles('STUDENT')
  async submitEnrollment(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(submitEnrollmentSchema)) dto: SubmitEnrollmentDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    return this.admissionService.submitEnrollmentRequest(user.id, dto, {
      ipAddress,
      correlationId: req.correlationId ?? null,
    });
  }

  @Get('admission/status')
  @UseGuards(RolesGuard)
  @Roles('STUDENT')
  async getEnrollmentStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.admissionService.getStudentEnrollmentStatus(user.id);
  }

  @Get('org/:orgId/admissions')
  @UseGuards(RolesGuard, OrgMembershipGuard)
  @Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
  @OrgSubRoles('ADMISSIONS_CAREER', 'ORG_ADMIN')
  async listOrgAdmissions(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Query(new ZodValidationPipe(listOrgAdmissionsQuerySchema)) query: ListOrgAdmissionsQueryDto,
  ) {
    return this.admissionService.listOrgAdmissions(orgId, query);
  }

  @Get('org/:orgId/applications')
  @UseGuards(RolesGuard, OrgMembershipGuard)
  @Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
  @OrgSubRoles('ADMISSIONS_CAREER', 'ORG_ADMIN')
  async listApplications(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Query(new ZodValidationPipe(listApplicationsSchema)) query: ListApplicationsDto,
  ) {
    return this.admissionService.listApplications(orgId, query);
  }

  @Patch('org/:orgId/applications/:id')
  @UseGuards(RolesGuard, OrgMembershipGuard)
  @Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
  @OrgSubRoles('ADMISSIONS_CAREER', 'ORG_ADMIN')
  async updateApplication(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateApplicationSchema)) dto: UpdateApplicationDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    return this.admissionService.updateApplication(orgId, id, user.id, user.role, dto, {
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
