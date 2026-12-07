import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
  ListSpecialtiesQueryDto,
  listSpecialtiesQuerySchema,
  UpdatePassingScoresDto,
  updatePassingScoresSchema,
  UpdateSpecialtyQuotaDto,
  updateSpecialtyQuotaSchema,
} from './specialties.dto';
import { SpecialtiesService } from './specialties.service';

@Controller()
export class SpecialtiesController {
  constructor(private readonly specialtiesService: SpecialtiesService) {}

  @Public()
  @Get('directions')
  async listDirections() {
    return this.specialtiesService.listDirections();
  }

  @Public()
  @Get('specialties')
  async listSpecialties(
    @Query(new ZodValidationPipe(listSpecialtiesQuerySchema)) query: ListSpecialtiesQueryDto,
  ) {
    return this.specialtiesService.listSpecialties(query);
  }

  @Public()
  @Get('specialties/:code')
  async getSpecialty(@Param('code') code: string) {
    return this.specialtiesService.getSpecialtyByCode(code);
  }

  @Get('org/:orgId/specialties')
  @UseGuards(RolesGuard, OrgMembershipGuard)
  @Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
  @OrgSubRoles('ORG_ADMIN', 'ADMISSIONS_CAREER')
  async listOrgSpecialties(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.specialtiesService.listOrgSpecialties(orgId);
  }

  @Patch('org/:orgId/specialties/:id/passing-scores')
  @UseGuards(RolesGuard, OrgMembershipGuard)
  @Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
  @OrgSubRoles('ORG_ADMIN', 'ADMISSIONS_CAREER')
  async updateOrgPassingScores(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) specialtyId: string,
    @Body(new ZodValidationPipe(updatePassingScoresSchema)) dto: UpdatePassingScoresDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    const actorRole = user.role === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : 'ORG_MEMBER';
    return this.specialtiesService.updateOrgSpecialtyPassingScores(
      orgId,
      specialtyId,
      user.id,
      actorRole,
      dto,
      {
        ipAddress,
        correlationId: req.correlationId ?? null,
      },
    );
  }

  @Patch([
    'org/:orgId/specialties/:specialtyId/quota',
    'org/:orgId/specialties/:specialtyId/admission',
  ])
  @UseGuards(RolesGuard, OrgMembershipGuard)
  @Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
  @OrgSubRoles('ORG_ADMIN', 'ADMISSIONS_CAREER')
  async updateOrgSpecialtyQuota(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('specialtyId', ParseUUIDPipe) specialtyId: string,
    @Body(new ZodValidationPipe(updateSpecialtyQuotaSchema)) dto: UpdateSpecialtyQuotaDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    const actorRole = user.role === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : 'ORG_MEMBER';
    return this.specialtiesService.updateOrgSpecialtyQuota(
      orgId,
      specialtyId,
      user.id,
      actorRole,
      dto,
      {
        ipAddress,
        correlationId: req.correlationId ?? null,
      },
    );
  }
}
