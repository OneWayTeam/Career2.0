import { Module } from '@nestjs/common';
import { GamificationModule } from '../gamification/gamification.module';
import { LearningOrgController } from './learning-org.controller';
import { LearningStudentController } from './learning-student.controller';
import { LearningService } from './learning.service';

@Module({
  imports: [GamificationModule],
  controllers: [LearningStudentController, LearningOrgController],
  providers: [LearningService],
  exports: [LearningService],
})
export class LearningModule {}
