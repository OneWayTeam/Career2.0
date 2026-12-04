import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CacheModule } from './cache/cache.module';
import {
  CorrelationIdInterceptor,
  GlobalExceptionFilter,
  JwtAuthGuard,
  RolesGuard,
  TransformResponseInterceptor,
} from './common';
import { validateEnv } from './config/env.config';
import { PrismaModule } from './database/prisma.module';
import { HealthModule } from './health/health.module';
import { AdminModule } from './modules/admin/admin.module';
import { AdmissionModule } from './modules/admission/admission.module';
import { AiModule } from './modules/ai/ai.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CareerModule } from './modules/career/career.module';
import { DiagnosticsModule } from './modules/diagnostics/diagnostics.module';
import { GamificationModule } from './modules/gamification/gamification.module';
import { LaborMarketModule } from './modules/labor-market/labor-market.module';
import { LearningModule } from './modules/learning/learning.module';
import { LegalModule } from './modules/legal/legal.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { ParentModule } from './modules/parent/parent.module';
import { RoadmapModule } from './modules/roadmap/roadmap.module';
import { SpecialtiesModule } from './modules/specialties/specialties.module';
import { StudentModule } from './modules/student/student.module';
import { UsersModule } from './modules/users/users.module';
import { QueueModule } from './queue/queue.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
    PrismaModule,
    CacheModule,
    QueueModule,
    StorageModule,
    HealthModule,
    AuthModule,
    UsersModule,
    AuditModule,
    LegalModule,
    AdminModule,
    StudentModule,
    ParentModule,
    DiagnosticsModule,
    SpecialtiesModule,
    AdmissionModule,
    RoadmapModule,
    GamificationModule,
    LearningModule,
    OrganizationsModule,
    LaborMarketModule,
    CareerModule,
    NotificationsModule,
    AiModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: CorrelationIdInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformResponseInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
