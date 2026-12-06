import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  OrgMembershipGuard,
  OrgSubRoles,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import {
  CreateAssignmentDto,
  createAssignmentSchema,
  CreateCourseDto,
  createCourseSchema,
  CreateLessonDto,
  createLessonSchema,
  EvaluateSubmissionDto,
  evaluateSubmissionSchema,
  ListOrgReviewsQueryDto,
  listOrgReviewsQuerySchema,
  ListOrgSubmissionsQueryDto,
  listOrgSubmissionsQuerySchema,
  SubmissionCommentDto,
  submissionCommentSchema,
  UpdateAssignmentDto,
  updateAssignmentSchema,
  UpdateCourseDto,
  updateCourseSchema,
  UpdateLessonDto,
  updateLessonSchema,
  UpsertModuleDto,
  upsertModuleSchema,
} from './learning.dto';
import { LearningService } from './learning.service';

@Controller('org/:orgId')
@UseGuards(RolesGuard, OrgMembershipGuard)
@Roles('ORG_MEMBER', 'PLATFORM_ADMIN')
export class LearningOrgController {
  constructor(private readonly learningService: LearningService) {}

  // ===========================================================================
  // METHODIST ENDPOINTS
  // ===========================================================================

  @Get('courses')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async listOrgCourses(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.learningService.listOrgCourses(orgId);
  }

  @Get('courses/:id')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async getOrgCourse(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
  ) {
    return this.learningService.getOrgCourse(orgId, courseId);
  }

  @Post('courses')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async createOrgCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body(new ZodValidationPipe(createCourseSchema)) dto: CreateCourseDto,
  ) {
    return this.learningService.createOrgCourse(orgId, user.id, dto);
  }

  @Patch('courses/:id')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async updateOrgCourse(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
    @Body(new ZodValidationPipe(updateCourseSchema)) dto: UpdateCourseDto,
  ) {
    return this.learningService.updateOrgCourse(orgId, courseId, dto);
  }

  @Delete('courses/:id')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async deleteOrgCourse(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
  ) {
    return this.learningService.deleteOrgCourse(orgId, courseId);
  }

  @Post('courses/:id/publish')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async publishOrgCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
  ) {
    return this.learningService.publishOrgCourse(orgId, courseId, user.id);
  }

  @Post('courses/:id/unpublish')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async unpublishOrgCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
  ) {
    return this.learningService.unpublishOrgCourse(orgId, courseId, user.id);
  }

  @Get('courses/:id/modules')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async listCourseModules(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
  ) {
    return this.learningService.listOrgCourseModules(orgId, courseId);
  }

  @Post('courses/:id/modules')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async createOrRenameModule(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
    @Body(new ZodValidationPipe(upsertModuleSchema)) dto: UpsertModuleDto,
  ) {
    return this.learningService.upsertOrgCourseModule(orgId, courseId, dto);
  }

  @Patch('courses/:id/modules/:moduleOrder')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async updateCourseModule(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
    @Param('moduleOrder', ParseIntPipe) moduleOrder: number,
    @Body(new ZodValidationPipe(upsertModuleSchema)) dto: UpsertModuleDto,
  ) {
    return this.learningService.upsertOrgCourseModule(orgId, courseId, {
      moduleOrder,
      moduleTitle: dto.moduleTitle,
    });
  }

  @Delete('courses/:id/modules/:moduleOrder')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async deleteCourseModule(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
    @Param('moduleOrder', ParseIntPipe) moduleOrder: number,
  ) {
    return this.learningService.deleteOrgCourseModule(orgId, courseId, moduleOrder);
  }

  @Post('courses/:id/lessons')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async createLesson(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
    @Body(new ZodValidationPipe(createLessonSchema)) dto: CreateLessonDto,
  ) {
    return this.learningService.createOrgLesson(orgId, courseId, dto);
  }

  @Patch('lessons/:id')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async updateLesson(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) lessonId: string,
    @Body(new ZodValidationPipe(updateLessonSchema)) dto: UpdateLessonDto,
  ) {
    return this.learningService.updateOrgLesson(orgId, lessonId, dto);
  }

  @Delete('lessons/:id')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async deleteLesson(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) lessonId: string,
  ) {
    return this.learningService.deleteOrgLesson(orgId, lessonId);
  }

  @Post('courses/:id/assignments')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async createAssignment(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) courseId: string,
    @Body(new ZodValidationPipe(createAssignmentSchema)) dto: CreateAssignmentDto,
  ) {
    return this.learningService.createOrgAssignment(orgId, courseId, dto);
  }

  @Patch('assignments/:id')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async updateAssignment(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) assignmentId: string,
    @Body(new ZodValidationPipe(updateAssignmentSchema)) dto: UpdateAssignmentDto,
  ) {
    return this.learningService.updateOrgAssignment(orgId, assignmentId, dto);
  }

  @Delete('assignments/:id')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async deleteAssignment(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) assignmentId: string,
  ) {
    return this.learningService.deleteOrgAssignment(orgId, assignmentId);
  }

  // ===========================================================================
  // TEACHER REVIEWER ENDPOINTS
  // ===========================================================================

  @Get('submissions')
  @OrgSubRoles('TEACHER_REVIEWER', 'ORG_ADMIN')
  async listSubmissions(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Query(new ZodValidationPipe(listOrgSubmissionsQuerySchema)) query: ListOrgSubmissionsQueryDto,
  ) {
    return this.learningService.listOrgSubmissions(orgId, query);
  }

  @Get('reviews')
  @OrgSubRoles('TEACHER_REVIEWER', 'ORG_ADMIN')
  async listReviews(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Query(new ZodValidationPipe(listOrgReviewsQuerySchema)) query: ListOrgReviewsQueryDto,
  ) {
    return this.learningService.listOrgReviews(orgId, query);
  }

  @Get('submissions/:id')
  @OrgSubRoles('TEACHER_REVIEWER', 'ORG_ADMIN')
  async getSubmission(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) submissionId: string,
  ) {
    return this.learningService.getOrgSubmissionById(orgId, submissionId);
  }

  @Post('submissions/:id/evaluate')
  @OrgSubRoles('TEACHER_REVIEWER', 'ORG_ADMIN')
  async evaluateSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) submissionId: string,
    @Body(new ZodValidationPipe(evaluateSubmissionSchema)) dto: EvaluateSubmissionDto,
  ) {
    return this.learningService.evaluateOrgSubmission(orgId, submissionId, user.id, dto);
  }

  @Post('submissions/:id/comments')
  @OrgSubRoles('TEACHER_REVIEWER', 'ORG_ADMIN')
  async addReviewerComment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) submissionId: string,
    @Body(new ZodValidationPipe(submissionCommentSchema)) dto: SubmissionCommentDto,
  ) {
    return this.learningService.addSubmissionComment(user, submissionId, dto, orgId);
  }
}
