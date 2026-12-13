import { Body, Controller, Get, Patch } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser, ZodValidationPipe } from '../../common';
import { UpdateMeDto, updateMeSchema } from './users.dto';
import { UsersService } from './users.service';

@Controller('me')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getMe(user.id, user.sessionId);
  }

  @Patch()
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateMeSchema)) dto: UpdateMeDto,
  ) {
    return this.usersService.updateMe(user.id, dto);
  }
}
