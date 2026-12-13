import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  RequestWithUser,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import {
  CreateParentInviteDto,
  createParentInviteSchema,
  JoinStudentGroupDto,
  joinStudentGroupSchema,
  SignStudentConsentDto,
  signStudentConsentSchema,
  UpdateStudentProfileDto,
  updateStudentProfileSchema,
} from './student.dto';
import { StudentService } from './student.service';

@Controller('student')
@UseGuards(RolesGuard)
@Roles('STUDENT')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get('profile')
  async getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.studentService.getOwnProfile(user.id);
  }

  @Patch('profile')
  async updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateStudentProfileSchema)) dto: UpdateStudentProfileDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    return this.studentService.updateOwnProfile(user.id, dto, ipAddress, req.correlationId ?? null);
  }

  @Post(['parent-invite', 'access-code/regenerate'])
  async createParentInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createParentInviteSchema)) dto: CreateParentInviteDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    return this.studentService.createParentInvite(
      user.id,
      dto,
      ipAddress,
      req.correlationId ?? null,
    );
  }

  @Post('groups/join')
  async joinGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(joinStudentGroupSchema)) dto: JoinStudentGroupDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    return this.studentService.joinGroupByInviteCode(
      user.id,
      dto,
      ipAddress,
      req.correlationId ?? null,
    );
  }

  @Get('consents')
  async listConsents(@CurrentUser() user: AuthenticatedUser) {
    return this.studentService.listConsents(user.id);
  }

  @Post('consents')
  async signConsent(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(signStudentConsentSchema)) dto: SignStudentConsentDto,
    @Req() req: RequestWithUser,
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    const rawUserAgent = req.headers['user-agent'];
    const userAgent = Array.isArray(rawUserAgent) ? rawUserAgent[0] : rawUserAgent;
    return this.studentService.signConsent(user.id, dto, {
      ipAddress,
      userAgent: userAgent ?? null,
      correlationId: req.correlationId ?? null,
    });
  }
}
