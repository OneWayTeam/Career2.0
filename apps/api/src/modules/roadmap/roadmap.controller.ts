import { Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser, Roles, RolesGuard } from '../../common';
import { RoadmapService } from './roadmap.service';

@Controller(['roadmap', 'student/roadmap'])
@UseGuards(RolesGuard)
@Roles('STUDENT')
export class RoadmapController {
  constructor(private readonly roadmapService: RoadmapService) {}

  @Get()
  async getRoadmap(@CurrentUser() user: AuthenticatedUser) {
    return this.roadmapService.getOrCreateStudentRoadmap(user.id);
  }

  @Get('progress')
  async getProgress(@CurrentUser() user: AuthenticatedUser) {
    return this.roadmapService.getRoadmapProgress(user.id);
  }

  @Get(['nodes/:id', 'steps/:id'])
  async getNode(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.roadmapService.getNodeById(user.id, id);
  }

  @Post(['nodes/:id/complete', 'steps/:id/complete'])
  async completeNode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.roadmapService.completeNode(user.id, id);
  }

  @Post(['nodes/:id/reopen', 'steps/:id/reopen'])
  async reopenNode(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.roadmapService.reopenNode(user.id, id);
  }
}
