import {
  Body,
  Controller,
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
  Public,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import {
  CreateAttemptDto,
  createAttemptSchema,
  ListQuestionsQueryDto,
  listQuestionsQuerySchema,
  SubmitAnswerDto,
  submitAnswerSchema,
} from './diagnostics.dto';
import { DiagnosticsService } from './diagnostics.service';

@Controller('diagnostics')
@UseGuards(RolesGuard)
export class DiagnosticsController {
  constructor(private readonly diagnosticsService: DiagnosticsService) {}

  @Public()
  @Get()
  async listDiagnostics() {
    return this.diagnosticsService.listDiagnostics();
  }

  @Public()
  @Get('active')
  async getActiveDiagnostic() {
    return this.diagnosticsService.getActiveDiagnostic();
  }

  @Public()
  @Get('questions')
  async listQuestions(
    @Query(new ZodValidationPipe(listQuestionsQuerySchema)) query: ListQuestionsQueryDto,
  ) {
    return this.diagnosticsService.listQuestions(query);
  }

  @Get('attempt')
  @Roles('STUDENT')
  async getCurrentAttempt(@CurrentUser() user: AuthenticatedUser) {
    return this.diagnosticsService.getCurrentAttempt(user.id);
  }

  @Get('skills')
  @Roles('STUDENT')
  async getSkillProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.diagnosticsService.getStudentSkillProfile(user.id);
  }

  @Post('attempts')
  @Roles('STUDENT')
  async createAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createAttemptSchema)) dto: CreateAttemptDto,
  ) {
    return this.diagnosticsService.createAttempt(user.id, dto);
  }

  @Get('attempts/:id')
  @Roles('STUDENT', 'PLATFORM_ADMIN')
  async getAttempt(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.diagnosticsService.getAttemptById(user.id, user.role, id);
  }

  @Post('attempts/:id/answer')
  @Roles('STUDENT')
  async submitAnswer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(submitAnswerSchema)) dto: SubmitAnswerDto,
  ) {
    return this.diagnosticsService.submitAnswer(user.id, id, dto);
  }

  @Post('attempts/:id/complete')
  @Roles('STUDENT')
  async completeAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.diagnosticsService.completeAttempt(user.id, id);
  }

  @Get('results/latest')
  @Roles('STUDENT')
  async getLatestResult(@CurrentUser() user: AuthenticatedUser) {
    return this.diagnosticsService.getLatestResult(user.id);
  }

  @Get('results/:id')
  @Roles('STUDENT', 'PLATFORM_ADMIN')
  async getResultById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.diagnosticsService.getResultById(user.id, user.role, id);
  }
}
