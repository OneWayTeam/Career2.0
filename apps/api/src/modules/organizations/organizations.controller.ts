import {
  Body,
  Controller,
  Delete,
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
  addressedInviteSchema,
  orgAnalyticsQuerySchema,
  type OrgAnalyticsPeriod,
  acceptAddressedInviteSchema,
  AddressedInviteDto,
  CreateCuratorNoteDto,
  UpdateCuratorNoteDto,
  updateCuratorNoteSchema,
  createCuratorNoteSchema,
  CreateOrgInviteDto,
  createOrgInviteSchema,
  CreateStudentGroupDto,
  createStudentGroupSchema,
  SetActiveSubRoleDto,
  setActiveSubRoleSchema,
  UpdateMemberRolesDto,
  updateMemberRolesSchema,
  UpdateOrganizationDto,
  updateOrganizationSchema,
  UpdateStudentGroupDto,
  updateStudentGroupSchema,
} from './organizations.dto';
import { OrganizationsService } from './organizations.service';

@Controller('org/:orgId')
@UseGuards(RolesGuard, OrgMembershipGuard)
@Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  // ===========================================================================
  // ORG_ADMIN ENDPOINTS
  // ===========================================================================

  @Get()
  @OrgSubRoles('ORG_ADMIN')
  async getOrganization(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.organizationsService.getOrganization(orgId);
  }

  @Patch()
  @OrgSubRoles('ORG_ADMIN')
  async updateOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body(new ZodValidationPipe(updateOrganizationSchema)) dto: UpdateOrganizationDto,
  ) {
    return this.organizationsService.updateOrganization(orgId, user.id, user.role, dto);
  }

  @Get('members')
  @OrgSubRoles('ORG_ADMIN')
  async listMembers(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.organizationsService.listMembers(orgId);
  }

  @Post('invites')
  @OrgSubRoles('ORG_ADMIN')
  async createInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body(new ZodValidationPipe(createOrgInviteSchema)) dto: CreateOrgInviteDto,
  ) {
    return this.organizationsService.createInvite(orgId, user.id, user.role, dto);
  }

  @Post('members/invitations')
  @OrgSubRoles('ORG_ADMIN')
  async inviteStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body(new ZodValidationPipe(addressedInviteSchema)) dto: AddressedInviteDto,
  ) {
    return this.organizationsService.createInvite(orgId, user.id, user.role, dto);
  }

  @Patch('members/:memberId/approve')
  @OrgSubRoles('ORG_ADMIN')
  async approveMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.organizationsService.approveMember(orgId, memberId, user.id, user.role);
  }

  @Patch('members/:memberId/roles')
  @OrgSubRoles('ORG_ADMIN')
  async updateMemberRoles(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body(new ZodValidationPipe(updateMemberRolesSchema)) dto: UpdateMemberRolesDto,
  ) {
    return this.organizationsService.updateMemberRoles(orgId, memberId, user.id, user.role, dto);
  }

  @Delete('members/:memberId')
  @OrgSubRoles('ORG_ADMIN')
  async removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.organizationsService.removeMember(orgId, memberId, user.id, user.role);
  }

  @Get('dashboard')
  @OrgSubRoles('ORG_ADMIN', 'METHODIST', 'CURATOR', 'ADMISSIONS_CAREER', 'TEACHER_REVIEWER')
  async getDashboard(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.organizationsService.getDashboard(orgId);
  }

  @Patch('me/active-role')
  @OrgSubRoles('ORG_ADMIN', 'METHODIST', 'CURATOR', 'ADMISSIONS_CAREER', 'TEACHER_REVIEWER')
  async setActiveSubRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body(new ZodValidationPipe(setActiveSubRoleSchema)) dto: SetActiveSubRoleDto,
  ) {
    return this.organizationsService.setActiveSubRole(orgId, user.id, dto.activeSubRole);
  }

  @Get('analytics')
  @OrgSubRoles('ORG_ADMIN', 'ADMISSIONS_CAREER')
  async getSchoolAnalytics(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Query(new ZodValidationPipe(orgAnalyticsQuerySchema))
    query: { period: OrgAnalyticsPeriod },
  ) {
    return this.organizationsService.getSchoolAnalytics(orgId, query.period);
  }

  @Get('analytics/overview')
  @OrgSubRoles('ORG_ADMIN', 'METHODIST', 'CURATOR', 'ADMISSIONS_CAREER', 'TEACHER_REVIEWER')
  async getAnalyticsOverview(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.organizationsService.getAnalyticsOverview(orgId);
  }

  // ===========================================================================
  // CURATOR ENDPOINTS
  // ===========================================================================

  @Get('groups')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async listGroups(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.organizationsService.listGroups(orgId);
  }

  @Post('groups')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async createGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body(new ZodValidationPipe(createStudentGroupSchema)) dto: CreateStudentGroupDto,
  ) {
    return this.organizationsService.createGroup(orgId, user.id, dto);
  }

  @Get('groups/:id')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async getGroup(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) groupId: string,
  ) {
    return this.organizationsService.getGroupById(orgId, groupId);
  }

  @Patch('groups/:id')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async updateGroup(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) groupId: string,
    @Body(new ZodValidationPipe(updateStudentGroupSchema)) dto: UpdateStudentGroupDto,
  ) {
    return this.organizationsService.updateGroup(orgId, groupId, dto);
  }

  @Delete('groups/:id')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async deleteGroup(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) groupId: string,
  ) {
    return this.organizationsService.deleteGroup(orgId, groupId);
  }

  @Post('groups/:id/invite-code')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async regenerateGroupInviteCode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) groupId: string,
  ) {
    return this.organizationsService.regenerateGroupInviteCode(orgId, groupId, user.id);
  }

  @Get('groups/:id/students')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async listGroupStudents(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) groupId: string,
  ) {
    return this.organizationsService.listGroupStudents(orgId, groupId, user.id);
  }

  @Get('students/:studentId/progress')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async getStudentProgress(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.organizationsService.getOrgStudentProgress(orgId, studentId);
  }

  @Patch('students/:studentId/note')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async updateStudentNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body(new ZodValidationPipe(updateCuratorNoteSchema)) dto: UpdateCuratorNoteDto,
  ) {
    return this.organizationsService.updateStudentCuratorNote(orgId, studentId, user.id, dto);
  }

  @Post('students/:studentId/notes')
  @OrgSubRoles('CURATOR', 'ORG_ADMIN')
  async addStudentNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body(new ZodValidationPipe(createCuratorNoteSchema)) dto: CreateCuratorNoteDto,
  ) {
    return this.organizationsService.addStudentCuratorNote(orgId, studentId, user.id, dto);
  }
}

@Controller('org/invites')
@UseGuards(RolesGuard)
export class OrgInvitesController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Public()
  @Post('preview')
  async previewInvite(
    @Body(new ZodValidationPipe(acceptAddressedInviteSchema)) dto: { token: string },
  ) {
    return this.organizationsService.previewInvite(dto.token);
  }

  @Post('accept')
  @Roles('STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN')
  async acceptAddressedInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(acceptAddressedInviteSchema)) dto: { token: string },
    @Req() req: RequestWithUser,
  ) {
    return this.organizationsService.acceptInvite(user.id, dto.token, req.correlationId ?? null);
  }

  @Post(':token/accept')
  @Roles('STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN')
  async acceptInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('token') token: string,
    @Req() req: RequestWithUser,
  ) {
    return this.organizationsService.acceptInvite(user.id, token, req.correlationId ?? null);
  }
}
