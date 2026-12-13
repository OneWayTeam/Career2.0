import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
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
  AppealSubmissionDto,
  appealSubmissionSchema,
  CompleteLessonDto,
  completeLessonSchema,
  ListTrialsQueryDto,
  listTrialsQuerySchema,
  SubmissionCommentDto,
  submissionCommentSchema,
  SubmitAssignmentDto,
  submitAssignmentSchema,
} from './learning.dto';
import { LearningService } from './learning.service';

@Controller()
@UseGuards(RolesGuard)
export class LearningStudentController {
  constructor(private readonly learningService: LearningService) {}

  @Public()
  @Get('trials')
  async listTrials(@Query(new ZodValidationPipe(listTrialsQuerySchema)) query: ListTrialsQueryDto) {
    return this.learningService.listTrials(query, true);
  }

  @Get('trials/my-enrollments')
  @Header('Cache-Control', 'private, no-store')
  @Roles('STUDENT')
  async listMyEnrollments(@CurrentUser() user: AuthenticatedUser) {
    return this.learningService.listStudentEnrollments(user.id);
  }

  @Public()
  @Get('trials/:id')
  async getTrial(@Param('id', ParseUUIDPipe) id: string) {
    return this.learningService.getPublishedCourseOrTrialById(id);
  }

  @Post('trials/:id/enroll')
  @Roles('STUDENT')
  async enrollInTrial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.learningService.enrollInCourseOrTrial(user.id, id);
  }

  @Get('trials/:id/progress')
  @Header('Cache-Control', 'private, no-store')
  @Roles('STUDENT')
  async getTrialProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.learningService.getTrialOrCourseProgress(user.id, id);
  }

  @Public()
  @Get('courses/:id')
  async getCourse(@Param('id', ParseUUIDPipe) id: string) {
    return this.learningService.getPublishedCourseOrTrialById(id);
  }

  @Public()
  @Get('courses/:id/modules')
  async getCourseModules(@Param('id', ParseUUIDPipe) id: string) {
    return this.learningService.getCourseModules(id);
  }

  @Get('lessons/:id')
  @Roles('STUDENT', 'ORG_MEMBER', 'PLATFORM_ADMIN')
  async getLesson(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.learningService.getLessonForUser(user, id);
  }

  @Post('lessons/:id/complete')
  @Roles('STUDENT')
  async completeLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(completeLessonSchema)) dto: CompleteLessonDto,
  ) {
    return this.learningService.completeLesson(user.id, id, dto);
  }

  @Post('assignments/:id/submit')
  @Roles('STUDENT')
  async submitAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(submitAssignmentSchema)) dto: SubmitAssignmentDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.learningService.submitAssignment(user.id, id, dto, idempotencyKey);
  }

  @Get('submissions/:id')
  @Header('Cache-Control', 'private, no-store')
  @Roles('STUDENT', 'ORG_MEMBER', 'PLATFORM_ADMIN')
  async getSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.learningService.getSubmissionForUser(user, id);
  }

  @Get('submissions/:id/comments')
  @Roles('STUDENT', 'ORG_MEMBER', 'PLATFORM_ADMIN')
  async listSubmissionComments(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.learningService.listSubmissionComments(user, id);
  }

  @Post('submissions/:id/comments')
  @Roles('STUDENT', 'ORG_MEMBER', 'PLATFORM_ADMIN')
  async addSubmissionComment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(submissionCommentSchema)) dto: SubmissionCommentDto,
  ) {
    return this.learningService.addSubmissionComment(user, id, dto);
  }

  @Post('submissions/:id/appeal')
  @Roles('STUDENT')
  async appealSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(appealSubmissionSchema)) dto: AppealSubmissionDto,
  ) {
    return this.learningService.appealSubmission(user.id, id, dto);
  }
}
