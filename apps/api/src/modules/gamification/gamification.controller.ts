import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser, Roles, RolesGuard } from '../../common';
import { GamificationService } from './gamification.service';

@Controller('gamification')
@UseGuards(RolesGuard)
@Roles('STUDENT')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('me')
  async getMyGamification(@CurrentUser() user: AuthenticatedUser) {
    return this.gamificationService.getStudentGamification(user.id);
  }
}
