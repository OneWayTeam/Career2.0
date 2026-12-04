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

  @Post('parent-invite')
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
}
