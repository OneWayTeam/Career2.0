import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  ParentChildGuard,
  RequestWithUser,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import {
  LinkChildDto,
  linkChildSchema,
  RevokeParentConsentDto,
  revokeParentConsentSchema,
  SetActiveChildDto,
  setActiveChildSchema,
  SignParentConsentDto,
  signParentConsentSchema,
} from './parent.dto';
import { ParentService } from './parent.service';

@Controller('parent')
@UseGuards(RolesGuard)
@Roles('PARENT', 'PLATFORM_ADMIN')
export class ParentController {
  constructor(private readonly parentService: ParentService) {}

  @Post('link-child')
  @Roles('PARENT')
  async linkChild(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(linkChildSchema)) dto: LinkChildDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    return this.parentService.linkChild(user.id, dto, ipAddress, req.correlationId ?? null);
  }

  @Post('children/link')
  @Roles('PARENT')
  async linkChildAlias(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(linkChildSchema)) dto: LinkChildDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    return this.parentService.linkChild(user.id, dto, ipAddress, req.correlationId ?? null);
  }

  @Patch('active-child')
  @Roles('PARENT')
  async setActiveChild(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(setActiveChildSchema)) dto: SetActiveChildDto,
  ) {
    return this.parentService.setActiveChild(user.id, dto.studentId);
  }

  @Get('children')
  async getChildren(@CurrentUser() user: AuthenticatedUser) {
    return this.parentService.listChildren(user.id);
  }

  @Get('children/:studentId/overview')
  @UseGuards(ParentChildGuard)
  async getChildOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.parentService.getChildOverview(user.id, user.role, studentId);
  }

  @Get('children/:studentId/diagnostic-report')
  @UseGuards(ParentChildGuard)
  async getChildDiagnosticReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.parentService.getChildDiagnosticReport(user.id, user.role, studentId);
  }

  @Get('children/:studentId/report')
  @UseGuards(ParentChildGuard)
  @Roles('PARENT', 'PLATFORM_ADMIN')
  async getChildReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.parentService.getChildReport(user.id, user.role, studentId);
  }

  @Get('consents')
  async getConsents(@CurrentUser() user: AuthenticatedUser) {
    return this.parentService.listConsents(user.id);
  }

  @Post('consents/:id/sign')
  @Roles('PARENT')
  async signConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(signParentConsentSchema)) dto: SignParentConsentDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    const rawUserAgent = req.headers['user-agent'];
    const userAgent = Array.isArray(rawUserAgent) ? rawUserAgent[0] : rawUserAgent;
    return this.parentService.signConsent(user.id, id, dto, {
      ipAddress,
      userAgent: userAgent ?? null,
      correlationId: req.correlationId ?? null,
    });
  }

  @Post('consents/:id/revoke')
  @Roles('PARENT')
  async revokeConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(revokeParentConsentSchema)) dto: RevokeParentConsentDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    const rawUserAgent = req.headers['user-agent'];
    const userAgent = Array.isArray(rawUserAgent) ? rawUserAgent[0] : rawUserAgent;
    return this.parentService.revokeConsent(user.id, id, dto, {
      ipAddress,
      userAgent: userAgent ?? null,
      correlationId: req.correlationId ?? null,
    });
  }

  @Post('consents/:id/withdraw')
  @Roles('PARENT')
  async withdrawConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(revokeParentConsentSchema)) dto: RevokeParentConsentDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    const rawUserAgent = req.headers['user-agent'];
    const userAgent = Array.isArray(rawUserAgent) ? rawUserAgent[0] : rawUserAgent;
    return this.parentService.revokeConsent(user.id, id, dto, {
      ipAddress,
      userAgent: userAgent ?? null,
      correlationId: req.correlationId ?? null,
    });
  }
}
