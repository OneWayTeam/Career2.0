import { Module } from '@nestjs/common';
import { GamificationModule } from '../gamification/gamification.module';
import { StudentController } from './student.controller';
import { StudentService } from './student.service';

@Module({
  imports: [GamificationModule],
  controllers: [StudentController],
  providers: [StudentService],
  exports: [StudentService],
})
export class StudentModule {}
