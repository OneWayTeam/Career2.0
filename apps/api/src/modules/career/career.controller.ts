import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  EnrolledStudentGuard,
  RequireEnrolled,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import { ListVacanciesQueryDto, listVacanciesQuerySchema } from './career.dto';
import { CareerService } from './career.service';

@Controller('career')
@UseGuards(RolesGuard, EnrolledStudentGuard)
@Roles('STUDENT', 'PLATFORM_ADMIN')
@RequireEnrolled()
export class CareerController {
  constructor(private readonly careerService: CareerService) {}

  @Get('vacancies')
  async listVacancies(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listVacanciesQuerySchema)) query: ListVacanciesQueryDto,
  ) {
    return this.careerService.listVacancies(user, query);
  }

  @Get('vacancies/:id')
  async getVacancyById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.careerService.getVacancyById(user, id);
  }

  @Post('vacancies/:id/save')
  async saveVacancy(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.careerService.toggleSavedVacancy(user, id, true);
  }

  @Delete('vacancies/:id/save')
  async unsaveVacancy(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.careerService.toggleSavedVacancy(user, id, false);
  }
}
