import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  RequestWithUser,
  Roles,
  ZodValidationPipe,
} from '../../common';
import {
  ApproveOrganizationDto,
  approveOrganizationSchema,
  CreateDiagnosticQuestionDto,
  createDiagnosticQuestionSchema,
  CreateLegalDocumentDto,
  createLegalDocumentSchema,
  GetAdminAiMonitorQueryDto,
  getAdminAiMonitorQuerySchema,
  ImportDiagnosticQuestionsDto,
  importDiagnosticQuestionsSchema,
  ListAdminAiRequestsQueryDto,
  listAdminAiRequestsQuerySchema,
  ListAdminConsentsQueryDto,
  listAdminConsentsQuerySchema,
  ListAdminOrganizationsQueryDto,
  listAdminOrganizationsQuerySchema,
  ListAdminUsersQueryDto,
  listAdminUsersQuerySchema,
  ListAuditLogsQueryDto,
  listAuditLogsQuerySchema,
  ListDiagnosticQuestionsQueryDto,
  listDiagnosticQuestionsQuerySchema,
  RejectOrganizationDto,
  rejectOrganizationSchema,
  UpdateAdminUserStatusDto,
  updateAdminUserStatusSchema,
  UpdateDiagnosticQuestionDto,
  updateDiagnosticQuestionSchema,
  UpdateFeatureFlagDto,
  updateFeatureFlagSchema,
  UpdateLegalDocumentDto,
  updateLegalDocumentSchema,
  VerifyOrganizationDto,
  verifyOrganizationSchema,
} from './admin.dto';
import { AdminActorContext, AdminService } from './admin.service';

function buildAdminContext(user: AuthenticatedUser, req: RequestWithUser): AdminActorContext {
  return {
    adminUserId: user.id,
    ipAddress: req.ip ?? req.socket?.remoteAddress,
    correlationId: req.correlationId,
  };
}

@Controller('admin')
@Roles('PLATFORM_ADMIN')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  async getDashboard() {
    return this.adminService.getDashboard();
  }

  @Get('users')
  async listUsers(
    @Query(new ZodValidationPipe(listAdminUsersQuerySchema))
    query: ListAdminUsersQueryDto,
  ) {
    return this.adminService.listUsers(query);
  }

  @Patch('users/:id/status')
  async updateUserStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateAdminUserStatusSchema)) dto: UpdateAdminUserStatusDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.updateUserStatus(id, dto, buildAdminContext(user, req));
  }

  @Get('organizations')
  async listOrganizations(
    @Query(new ZodValidationPipe(listAdminOrganizationsQuerySchema))
    query: ListAdminOrganizationsQueryDto,
  ) {
    return this.adminService.listOrganizations(query);
  }

  @Get('organizations/pending')
  async listPendingOrganizations() {
    return this.adminService.listPendingOrganizations();
  }

  @Patch('organizations/:id/verify')
  async verifyOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(verifyOrganizationSchema)) dto: VerifyOrganizationDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.verifyOrganization(id, dto, buildAdminContext(user, req));
  }

  @Post('organizations/:id/approve')
  @HttpCode(HttpStatus.OK)
  async approveOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(approveOrganizationSchema)) dto: ApproveOrganizationDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.approveOrganization(id, dto, buildAdminContext(user, req));
  }

  @Post('organizations/:id/reject')
  @HttpCode(HttpStatus.OK)
  async rejectOrganization(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(rejectOrganizationSchema)) dto: RejectOrganizationDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.rejectOrganization(id, dto, buildAdminContext(user, req));
  }

  @Get('diagnostic-questions')
  async listDiagnosticQuestions(
    @Query(new ZodValidationPipe(listDiagnosticQuestionsQuerySchema))
    query: ListDiagnosticQuestionsQueryDto,
  ) {
    return this.adminService.listDiagnosticQuestions(query);
  }

  @Post('diagnostic-questions')
  async createDiagnosticQuestion(
    @Body(new ZodValidationPipe(createDiagnosticQuestionSchema))
    dto: CreateDiagnosticQuestionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.createDiagnosticQuestion(dto, buildAdminContext(user, req));
  }

  @Patch('diagnostic-questions/:id')
  async updateDiagnosticQuestion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateDiagnosticQuestionSchema))
    dto: UpdateDiagnosticQuestionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.updateDiagnosticQuestion(id, dto, buildAdminContext(user, req));
  }

  @Delete('diagnostic-questions/:id')
  async deleteDiagnosticQuestion(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.deleteDiagnosticQuestion(id, buildAdminContext(user, req));
  }

  @Post('diagnostic-questions/import')
  async importDiagnosticQuestions(
    @Body(new ZodValidationPipe(importDiagnosticQuestionsSchema))
    dto: ImportDiagnosticQuestionsDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.importDiagnosticQuestions(dto, buildAdminContext(user, req));
  }

  @Get('legal-documents')
  async listLegalDocuments() {
    return this.adminService.listLegalDocuments();
  }

  @Get('legal-versions')
  async listLegalVersions() {
    return this.adminService.listLegalDocuments();
  }

  @Post('legal-documents')
  async createLegalDocument(
    @Body(new ZodValidationPipe(createLegalDocumentSchema)) dto: CreateLegalDocumentDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.createLegalDocument(dto, buildAdminContext(user, req));
  }

  @Post('legal-versions')
  async createLegalVersion(
    @Body(new ZodValidationPipe(createLegalDocumentSchema)) dto: CreateLegalDocumentDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.createLegalDocument(dto, buildAdminContext(user, req));
  }

  @Patch('legal-documents/:id')
  async updateLegalDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateLegalDocumentSchema)) dto: UpdateLegalDocumentDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.updateLegalDocument(id, dto, buildAdminContext(user, req));
  }

  @Delete('legal-documents/:id')
  async deleteLegalDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.deleteLegalDocument(id, buildAdminContext(user, req));
  }

  @Get('audit-logs')
  async listAuditLogs(
    @Query(new ZodValidationPipe(listAuditLogsQuerySchema)) query: ListAuditLogsQueryDto,
  ) {
    return this.adminService.listAuditLogs(query);
  }

  @Get('metrics/system')
  async getSystemMetrics() {
    return this.adminService.getSystemMetrics();
  }

  @Get('consents')
  async listConsents(
    @Query(new ZodValidationPipe(listAdminConsentsQuerySchema)) query: ListAdminConsentsQueryDto,
  ) {
    return this.adminService.listConsents(query);
  }

  @Get('ai/requests')
  async listAiRequests(
    @Query(new ZodValidationPipe(listAdminAiRequestsQuerySchema))
    query: ListAdminAiRequestsQueryDto,
  ) {
    return this.adminService.listAiRequests(query);
  }

  @Get('ai/monitor')
  async getAiMonitor(
    @Query(new ZodValidationPipe(getAdminAiMonitorQuerySchema))
    query: GetAdminAiMonitorQueryDto,
  ) {
    return this.adminService.getAiMonitor(query);
  }

  @Get('feature-flags')
  async listFeatureFlags() {
    return this.adminService.listFeatureFlags();
  }

  @Patch('feature-flags/:key')
  async updateFeatureFlag(
    @Param('key') key: string,
    @Body(new ZodValidationPipe(updateFeatureFlagSchema)) dto: UpdateFeatureFlagDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
  ) {
    return this.adminService.updateFeatureFlag(key, dto, buildAdminContext(user, req));
  }
}
