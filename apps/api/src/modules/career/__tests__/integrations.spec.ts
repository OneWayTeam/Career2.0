import { BadRequestException, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { CacheModule } from '../../../cache/cache.module';
import { CacheService } from '../../../cache/cache.service';
import { AuthenticatedUser, EnrolledStudentGuard, RolesGuard } from '../../../common';
import { PrismaModule } from '../../../database/prisma.module';
import { PrismaService } from '../../../database/prisma.service';
import { EmailAdapter } from '../../../integrations/email/email.adapter';
import { HhAdapter } from '../../../integrations/hh/hh.adapter';
import { TelegramAdapter } from '../../../integrations/telegram/telegram.adapter';
import {
  ALL_QUEUE_NAMES,
  buildIdempotentJobId,
  QUEUE_CONFIGS,
  QUEUE_NAMES,
} from '../../../queue/queue.constants';
import { QueueModule } from '../../../queue/queue.module';
import { QueueService } from '../../../queue/queue.service';
import {
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_AVATAR_SIZE_BYTES,
  validateFileMagicBytes,
} from '../../../storage/storage.dto';
import { StorageModule } from '../../../storage/storage.module';
import { StorageService } from '../../../storage/storage.service';
import { CertificatesProcessor } from '../../../workers/certificates.processor';
import { FileProcessingProcessor } from '../../../workers/file-processing.processor';
import { WorkersModule } from '../../../workers/workers.module';
import { AuditModule } from '../../audit/audit.module';
import { AuditService } from '../../audit/audit.service';
import { LaborMarketModule } from '../../labor-market/labor-market.module';
import { LaborMarketService } from '../../labor-market/labor-market.service';
import { NotificationsModule } from '../../notifications/notifications.module';
import { NotificationsService } from '../../notifications/notifications.service';
import { CareerController } from '../career.controller';
import { CareerModule } from '../career.module';
import { CareerService } from '../career.service';

function createHttpExecutionContext(
  user: AuthenticatedUser | undefined,
  controllerClass: unknown = CareerController,
  handler: (...args: never[]) => unknown = CareerController.prototype.listVacancies,
): ExecutionContext {
  const request = {
    user,
    headers: {},
    params: {},
  };

  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => ({}),
    }),
    getClass: () => controllerClass as ReturnType<ExecutionContext['getClass']>,
    getHandler: () => handler as ReturnType<ExecutionContext['getHandler']>,
  } as unknown as ExecutionContext;
}

describe('External Integrations, Queues, Storage & Labor Market Security Suite', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe('1. Career Vacancies ENROLLED Gate vs Pre-Enrollment Career Outlook', () => {
    let careerService: CareerService;
    let careerController: CareerController;
    let enrolledGuard: EnrolledStudentGuard;
    let rolesGuard: RolesGuard;
    let mockPrisma: {
      studentProfile: { findUnique: jest.Mock };
      vacancyCache: { findMany: jest.Mock; count: jest.Mock; findFirst: jest.Mock };
      savedVacancy: { findMany: jest.Mock; findUnique: jest.Mock; upsert: jest.Mock };
      marketAnalyticsSnapshot: { findFirst: jest.Mock };
      specialty: { findFirst: jest.Mock };
    };

    beforeEach(() => {
      mockPrisma = {
        studentProfile: { findUnique: jest.fn() },
        vacancyCache: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: '11111111-1111-4111-8111-111111111111',
              source: 'PARTNER',
              externalId: 'guap-partner-001',
              title: 'Стажёр-разработчик TypeScript / NestJS',
              employerName: 'Технологический партнёр ГУАП «АэроСофт»',
              city: 'Санкт-Петербург',
              format: 'HYBRID',
              employmentType: 'INTERNSHIP',
              salaryFromRub: 75_000,
              salaryToRub: 105_000,
              specialtyCodes: ['09.03.04'],
              requiredSkills: ['PROG', 'ALGO'],
              externalUrl: 'https://example.org/vacancy/1',
              isActive: true,
              publishedAt: new Date('2026-12-01T09:00:00.000Z'),
              syncedAt: new Date('2026-12-04T09:00:00.000Z'),
            },
          ]),
          count: jest.fn().mockResolvedValue(1),
          findFirst: jest.fn(),
        },
        savedVacancy: {
          findMany: jest.fn().mockResolvedValue([]),
          findUnique: jest.fn().mockResolvedValue(null),
          upsert: jest.fn(),
        },
        marketAnalyticsSnapshot: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'snap-spb-1',
            region: 'Санкт-Петербург',
            snapshotDate: new Date('2026-12-01'),
            source: 'HH_RU_AGGREGATE',
            topDemandTracks: [
              {
                track: 'Программная инженерия',
                demandIndex: 94,
                juniorSalaryRub: 130_000,
                middleSalaryRub: 230_000,
                yoyGrowthPercent: 18,
              },
            ],
          }),
        },
        specialty: {
          findFirst: jest.fn().mockResolvedValue({
            code: '09.03.04',
            title: 'Программная инженерия',
            keySkills: ['PROG', 'ALGO', 'TEAMWORK'],
            averageJuniorSalaryRub: 140_000,
          }),
        },
      };

      careerService = new CareerService(mockPrisma as unknown as PrismaService);
      careerController = new CareerController(careerService);
      enrolledGuard = new EnrolledStudentGuard(mockPrisma as unknown as PrismaService);
      rolesGuard = new RolesGuard(new Reflector());
    });

    it('rejects non-ENROLLED students (NOT_APPLIED / PENDING / REJECTED) on GET /career/vacancies with 403 Forbidden', async () => {
      const student: AuthenticatedUser = {
        id: 'student-applicant-1',
        email: 'applicant@guap-demo.ru',
        role: 'STUDENT',
        sessionId: 'sess-applicant',
      };

      for (const nonEnrolledStatus of ['NOT_APPLIED', 'PENDING', 'REJECTED'] as const) {
        mockPrisma.studentProfile.findUnique.mockResolvedValueOnce({
          enrollmentStatus: nonEnrolledStatus,
        });
        const guardCtx = createHttpExecutionContext(student);
        await expect(enrolledGuard.canActivate(guardCtx)).rejects.toThrow(ForbiddenException);

        mockPrisma.studentProfile.findUnique.mockResolvedValueOnce({
          enrollmentStatus: nonEnrolledStatus,
        });
        await expect(
          careerController.listVacancies(student, { page: 1, limit: 20 }),
        ).rejects.toThrow(ForbiddenException);
      }

      expect(mockPrisma.vacancyCache.findMany).not.toHaveBeenCalled();
    });

    it('rejects PARENT role on GET /career/vacancies with 403 Forbidden', async () => {
      const parentUser: AuthenticatedUser = {
        id: 'parent-1',
        email: 'parent@guap-demo.ru',
        role: 'PARENT',
        sessionId: 'sess-parent',
      };

      const ctx = createHttpExecutionContext(parentUser);
      expect(() => rolesGuard.canActivate(ctx)).toThrow(ForbiddenException);
      await expect(
        careerController.listVacancies(parentUser, { page: 1, limit: 20 }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows ENROLLED student on GET /career/vacancies and returns active vacancies', async () => {
      const enrolledStudent: AuthenticatedUser = {
        id: 'student-enrolled-1',
        email: 'enrolled@guap-demo.ru',
        role: 'STUDENT',
        sessionId: 'sess-enrolled',
      };

      mockPrisma.studentProfile.findUnique.mockResolvedValue({
        enrollmentStatus: 'ENROLLED',
      });

      const ctx = createHttpExecutionContext(enrolledStudent);
      expect(rolesGuard.canActivate(ctx)).toBe(true);
      await expect(enrolledGuard.canActivate(ctx)).resolves.toBe(true);

      const response = await careerController.listVacancies(enrolledStudent, {
        page: 1,
        limit: 20,
      });

      expect(response.items).toHaveLength(1);
      expect(response.items[0]?.title).toContain('TypeScript / NestJS');
      expect(response.pagination.total).toBe(1);
    });

    it('serves GET /market/career-outlook to ALL students even before enrollment', async () => {
      const cache = new CacheService();
      const hhAdapter = new HhAdapter(mockPrisma as unknown as PrismaService);
      const mockAudit = { log: jest.fn().mockResolvedValue(undefined) };
      const laborMarketService = new LaborMarketService(
        mockPrisma as unknown as PrismaService,
        cache,
        hhAdapter,
        mockAudit as unknown as AuditService,
      );

      const outlook = await laborMarketService.getCareerOutlook({
        region: 'Санкт-Петербург',
        specialtyCode: '09.03.04',
      });

      expect(outlook.region).toBe('Санкт-Петербург');
      expect(outlook.specialtyCode).toBe('09.03.04');
      expect(outlook.averageJuniorSalaryRub).toBe(140_000);
      expect(outlook.demandIndex).toBe(94);
      expect(outlook.topSkills.length).toBeGreaterThan(0);

      await cache.onModuleDestroy();
    });
  });

  describe('2. HhAdapter Live Aggregation & Automatic PostgreSQL Snapshot Fallback', () => {
    let mockPrisma: {
      marketAnalyticsSnapshot: { findFirst: jest.Mock; upsert: jest.Mock };
      vacancyCache: { findMany: jest.Mock; upsert: jest.Mock };
      specialty: { findFirst: jest.Mock };
    };
    let hhAdapter: HhAdapter;

    beforeEach(() => {
      mockPrisma = {
        marketAnalyticsSnapshot: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'snap-fallback-1',
            region: 'Санкт-Петербург',
            snapshotDate: new Date('2026-12-01T00:00:00.000Z'),
            source: 'HH_RU_AGGREGATE',
            topDemandTracks: [
              {
                track: 'Информационная безопасность',
                demandIndex: 91,
                juniorSalaryRub: 125_000,
                middleSalaryRub: 225_000,
                yoyGrowthPercent: 22,
              },
            ],
          }),
          upsert: jest.fn().mockResolvedValue({}),
        },
        vacancyCache: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'cached-vac-1',
              source: 'HH_RU',
              externalId: 'hh-demo-900003',
              title: 'Инженер-стажёр встраиваемых систем (C/C++, STM32)',
              employerName: 'КБ Навигационных систем',
              city: 'Санкт-Петербург',
              format: 'OFFICE',
              employmentType: 'INTERNSHIP',
              salaryFromRub: 85_000,
              salaryToRub: 120_000,
              specialtyCodes: ['24.03.02', '10.05.03'],
              requiredSkills: ['EMBEDDED', 'CYBERSEC'],
              externalUrl: 'https://hh.ru/vacancy/900003',
              isActive: true,
              publishedAt: new Date('2026-12-01T09:00:00.000Z'),
            },
          ]),
          upsert: jest.fn().mockResolvedValue({}),
        },
        specialty: {
          findFirst: jest.fn().mockResolvedValue({
            title: 'Информационная безопасность автоматизированных систем',
          }),
        },
      };

      hhAdapter = new HhAdapter(mockPrisma as unknown as PrismaService);
    });

    it('sends compliant User-Agent and aggregates salaries & skills when hh.ru responds 200', async () => {
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          found: 140,
          items: [
            {
              id: '100501',
              name: 'Junior Backend Developer (TypeScript)',
              employer: { name: 'ГУАП ТехЛаб' },
              area: { name: 'Санкт-Петербург' },
              salary: { from: 100_000, to: 140_000, currency: 'RUR', gross: true },
              schedule: { id: 'remote' },
              employment: { id: 'probation' },
              experience: { id: 'noExperience' },
              alternate_url: 'https://hh.ru/vacancy/100501',
              published_at: '2026-12-03T10:00:00.000Z',
              key_skills: [{ name: 'TypeScript' }, { name: 'PostgreSQL' }],
            },
          ],
        }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const result = await hhAdapter.fetchMarketDataWithFallback({
        searchText: 'TypeScript Junior',
        region: 'Санкт-Петербург',
        specialtyCode: '09.03.04',
        maxRetries: 0,
      });

      expect(result.isFallback).toBe(false);
      expect(result.source).toBe('HH_RU_LIVE');
      expect(result.vacancies).toHaveLength(1);
      expect(result.vacancies[0]?.format).toBe('REMOTE');
      expect(result.vacancies[0]?.employmentType).toBe('INTERNSHIP');
      // 100_000 * 0.87 net normalization = 87_000
      expect(result.vacancies[0]?.salaryFromRub).toBe(87_000);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const calledInit = fetchMock.mock.calls[0]?.[1] as { headers?: Record<string, string> };
      expect(calledInit.headers?.['User-Agent']).toContain('CareerNavigatorGUAP/2.0');
    });

    it('falls back automatically to last valid PostgreSQL snapshot on network failure', async () => {
      global.fetch = jest
        .fn()
        .mockRejectedValue(new Error('connect ETIMEDOUT api.hh.ru:443')) as unknown as typeof fetch;

      const fallbackResult = await hhAdapter.fetchMarketDataWithFallback({
        searchText: 'Информационная безопасность',
        region: 'Санкт-Петербург',
        specialtyCode: '10.05.03',
        maxRetries: 1,
        retryDelayMs: 5,
      });

      expect(fallbackResult.isFallback).toBe(true);
      expect(fallbackResult.source).toBe('POSTGRES_SNAPSHOT_FALLBACK');
      expect(fallbackResult.fallbackReason).toContain('ETIMEDOUT');
      expect(fallbackResult.juniorSalaryRub).toBe(125_000);
      expect(fallbackResult.demandIndex).toBe(91);
      expect(fallbackResult.vacancies).toHaveLength(1);
      expect(fallbackResult.vacancies[0]?.externalId).toBe('hh-demo-900003');
      expect(mockPrisma.marketAnalyticsSnapshot.findFirst).toHaveBeenCalledWith({
        where: { region: 'Санкт-Петербург' },
        orderBy: { snapshotDate: 'desc' },
      });
    });
  });

  describe('3. S3/MinIO StorageService — MIME, Size, Magic-Byte & IDOR Protection', () => {
    let storageService: StorageService;
    let queueService: QueueService;
    let mockPrisma: {
      fileAsset: {
        create: jest.Mock;
        findUnique: jest.Mock;
        update: jest.Mock;
      };
      orgMember: { findUnique: jest.Mock };
      auditLog: { create: jest.Mock };
    };

    const ownerStudent: AuthenticatedUser = {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'owner@guap-demo.ru',
      role: 'STUDENT',
      sessionId: 'sess-owner',
    };

    const attackerStudent: AuthenticatedUser = {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'attacker@guap-demo.ru',
      role: 'STUDENT',
      sessionId: 'sess-attacker',
    };

    const adminUser: AuthenticatedUser = {
      id: '44444444-4444-4444-8444-444444444444',
      email: 'admin@guap-demo.ru',
      role: 'PLATFORM_ADMIN',
      sessionId: 'sess-admin',
    };

    beforeEach(() => {
      mockPrisma = {
        fileAsset: {
          create: jest.fn().mockImplementation(async ({ data }) => ({
            ...data,
            createdAt: new Date('2026-12-04T10:00:00.000Z'),
            deletedAt: null,
          })),
          findUnique: jest.fn(),
          update: jest.fn().mockImplementation(async ({ where, data }) => ({
            id: where.id,
            ownerUserId: ownerStudent.id,
            organizationId: null,
            bucket: 'career-nav-uploads',
            storageKey: 'assignment_attachment/file.pdf',
            originalFilename: 'file.pdf',
            mimeType: 'application/pdf',
            sizeBytes: BigInt(1024),
            sha256: null,
            status: data.status ?? 'UPLOADED',
            deletedAt: data.deletedAt ?? null,
            createdAt: new Date(),
          })),
        },
        orgMember: { findUnique: jest.fn().mockResolvedValue(null) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
      };

      const mockAudit = { log: jest.fn().mockResolvedValue(undefined) };
      queueService = new QueueService(mockPrisma as unknown as PrismaService);
      storageService = new StorageService(
        mockPrisma as unknown as PrismaService,
        mockAudit as unknown as AuditService,
        queueService,
      );
    });

    afterEach(async () => {
      storageService.onModuleDestroy();
      await queueService.onModuleDestroy();
    });

    it('rejects disallowed MIME types (executables, HTML, SVG)', async () => {
      for (const unsafeMime of [
        'application/x-msdownload',
        'application/x-sh',
        'text/html',
        'image/svg+xml',
      ]) {
        await expect(
          storageService.createPresignedUploadUrl(ownerStudent, {
            filename: 'payload.bin',
            mimeType: unsafeMime,
            sizeBytes: 4096,
            purpose: 'ASSIGNMENT_ATTACHMENT',
          }),
        ).rejects.toThrow(BadRequestException);
      }

      // PDF is allowed as attachment, but NOT as an avatar
      await expect(
        storageService.createPresignedUploadUrl(ownerStudent, {
          filename: 'avatar.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 4096,
          purpose: 'AVATAR',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects disguised executables and mismatched magic bytes while accepting valid signatures', async () => {
      // Windows MZ/PE executable disguised as a PDF
      const disguisedExeBuffer = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
      const exeCheck = validateFileMagicBytes(disguisedExeBuffer, 'application/pdf');
      expect(exeCheck.valid).toBe(false);
      expect(exeCheck.detectedSignature).toBe('EXECUTABLE_PE_MZ');

      await expect(
        storageService.createPresignedUploadUrl(ownerStudent, {
          filename: 'report.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 2048,
          purpose: 'ASSIGNMENT_ATTACHMENT',
          headerBytesBase64: disguisedExeBuffer.toString('base64'),
        }),
      ).rejects.toThrow(BadRequestException);

      // Valid PDF signature (%PDF-1.7)
      const validPdfBuffer = Buffer.from('%PDF-1.7\n1 0 obj\n', 'utf8');
      expect(validateFileMagicBytes(validPdfBuffer, 'application/pdf').valid).toBe(true);

      const issued = await storageService.createPresignedUploadUrl(ownerStudent, {
        filename: 'solution.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 12_400,
        purpose: 'ASSIGNMENT_ATTACHMENT',
        headerBytesBase64: validPdfBuffer.toString('base64'),
      });

      expect(issued.uploadUrl).toContain('X-Amz-Signature=');
      expect(issued.asset.ownerUserId).toBe(ownerStudent.id);
      expect(issued.asset.sizeBytes).toBe(12_400);
    });

    it('rejects oversized avatars (> 5MB) and oversized attachments (> 20MB)', async () => {
      await expect(
        storageService.createPresignedUploadUrl(ownerStudent, {
          filename: 'huge-avatar.png',
          mimeType: 'image/png',
          sizeBytes: MAX_AVATAR_SIZE_BYTES + 1,
          purpose: 'AVATAR',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        storageService.createPresignedUploadUrl(ownerStudent, {
          filename: 'huge-archive.zip',
          mimeType: 'application/zip',
          sizeBytes: MAX_ATTACHMENT_SIZE_BYTES + 1,
          purpose: 'ASSIGNMENT_ATTACHMENT',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('enforces strict IDOR protection (403 Forbidden) when another user requests download or delete', async () => {
      const privateFileId = '55555555-5555-4555-8555-555555555555';
      mockPrisma.fileAsset.findUnique.mockResolvedValue({
        id: privateFileId,
        ownerUserId: ownerStudent.id,
        organizationId: null,
        bucket: 'career-nav-uploads',
        storageKey: `admission_document/${ownerStudent.id}/${privateFileId}-passport.pdf`,
        originalFilename: 'passport.pdf',
        mimeType: 'application/pdf',
        sizeBytes: BigInt(98_304),
        sha256: null,
        status: 'UPLOADED',
        deletedAt: null,
        createdAt: new Date('2026-12-04T10:00:00.000Z'),
      });

      // Another student attempting IDOR download -> 403 Forbidden
      await expect(
        storageService.getPresignedDownloadUrl(attackerStudent, privateFileId),
      ).rejects.toThrow(ForbiddenException);

      // Another student attempting IDOR delete -> 403 Forbidden
      await expect(storageService.deleteFile(attackerStudent, privateFileId)).rejects.toThrow(
        ForbiddenException,
      );

      // Legitimate owner -> presigned GET URL granted
      const ownerDownload = await storageService.getPresignedDownloadUrl(
        ownerStudent,
        privateFileId,
      );
      expect(ownerDownload.fileId).toBe(privateFileId);
      expect(ownerDownload.downloadUrl).toContain('X-Amz-Signature=');

      // Platform Admin -> presigned GET URL granted
      const adminDownload = await storageService.getPresignedDownloadUrl(adminUser, privateFileId);
      expect(adminDownload.fileId).toBe(privateFileId);
    });
  });

  describe('4. QueueService — Idempotent Job Keys, Retries, Backoff & DLQ for All 6 Queues', () => {
    let queueService: QueueService;
    let mockPrisma: { auditLog: { create: jest.Mock } };

    beforeEach(() => {
      mockPrisma = {
        auditLog: { create: jest.fn().mockResolvedValue({}) },
      };
      queueService = new QueueService(mockPrisma as unknown as PrismaService);
    });

    afterEach(async () => {
      await queueService.onModuleDestroy();
    });

    it('configures all 6 required queues with attempts=3, exponential backoff, timeouts, and *-dlq', () => {
      expect(ALL_QUEUE_NAMES).toEqual([
        'ai-grading',
        'notifications',
        'labor-market-sync',
        'recommendations',
        'certificates',
        'file-processing',
      ]);

      for (const name of ALL_QUEUE_NAMES) {
        const cfg = QUEUE_CONFIGS[name];
        expect(cfg.attempts).toBe(3);
        expect(cfg.backoffDelayMs).toBeGreaterThan(0);
        expect(cfg.timeoutMs).toBeGreaterThan(0);
        expect(cfg.concurrency).toBeGreaterThan(0);
        expect(cfg.dlqName).toBe(`${name}-dlq`);
      }
    });

    it('produces deterministic, BullMQ-safe idempotent job keys and deduplicates across all 6 queues', async () => {
      const aiPayload = {
        submissionId: 'sub-001',
        assignmentId: 'asgn-001',
        rubricId: 'rubric-001',
        studentId: 'stu-001',
        attemptNumber: 1,
      };
      const notifPayload = {
        notificationId: 'notif-001',
        userId: 'stu-001',
        category: 'LEARNING' as const,
        title: 'Проверка завершена',
        body: 'Ваша работа оценена',
        channels: ['EMAIL' as const, 'TELEGRAM' as const],
      };
      const marketPayload = {
        region: 'Санкт-Петербург',
        specialtyCode: '09.03.04',
        dateBucket: '2026-12-04T12',
      };
      const recPayload = {
        studentId: 'stu-001',
        triggerSource: 'DIAGNOSTIC_COMPLETED' as const,
        sourceEntityId: 'attempt-001',
      };
      const certPayload = {
        certificateId: 'cert-001',
        enrollmentId: 'enr-001',
        studentId: 'stu-001',
        courseId: 'course-001',
        organizationId: 'org-guap',
      };
      const filePayload = {
        fileId: 'file-001',
        ownerUserId: 'stu-001',
        bucket: 'career-nav-uploads',
        objectKey: 'assignment_attachment/stu-001/file-001.pdf',
        mimeType: 'application/pdf',
      };

      const firstResults = await Promise.all([
        queueService.enqueueAiGrading(aiPayload),
        queueService.enqueueNotification(notifPayload),
        queueService.enqueueLaborMarketSync(marketPayload),
        queueService.enqueueRecommendations(recPayload),
        queueService.enqueueCertificate(certPayload),
        queueService.enqueueFileProcessing(filePayload),
      ]);

      const secondResults = await Promise.all([
        queueService.enqueue(QUEUE_NAMES.AI_GRADING, aiPayload),
        queueService.enqueue(
          QUEUE_NAMES.NOTIFICATIONS,
          // Reversed channel order must still resolve to the exact same idempotent key!
          { ...notifPayload, channels: ['TELEGRAM', 'EMAIL'] },
        ),
        queueService.enqueue(QUEUE_NAMES.LABOR_MARKET_SYNC, marketPayload),
        queueService.enqueue(QUEUE_NAMES.RECOMMENDATIONS, recPayload),
        queueService.enqueue(QUEUE_NAMES.CERTIFICATES, certPayload),
        queueService.enqueue(QUEUE_NAMES.FILE_PROCESSING, filePayload),
      ]);

      for (let i = 0; i < ALL_QUEUE_NAMES.length; i += 1) {
        const first = firstResults[i]!;
        const second = secondResults[i]!;

        expect(first.deduplicated).toBe(false);
        expect(second.deduplicated).toBe(true);
        expect(first.jobId).toBe(second.jobId);
        // BullMQ v5 custom jobId must never contain ':'
        expect(first.jobId.includes(':')).toBe(false);
        expect(first.dlqName).toBe(`${ALL_QUEUE_NAMES[i]}-dlq`);
      }

      // Changing the logical entity produces a distinct jobId
      const nextAttemptJobId = buildIdempotentJobId(QUEUE_NAMES.AI_GRADING, {
        ...aiPayload,
        attemptNumber: 2,
      });
      expect(nextAttemptJobId).not.toBe(firstResults[0]?.jobId);

      // Moving exhausted job to DLQ records MOVED_TO_DLQ lifecycle log
      const dlqResult = await queueService.moveToDlq(
        QUEUE_NAMES.AI_GRADING,
        firstResults[0]!.jobId,
        aiPayload,
        3,
        'LLM provider timeout after 3 attempts',
      );
      expect(dlqResult.dlqName).toBe('ai-grading-dlq');
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'BACKGROUND_JOB_MOVED_TO_DLQ',
            targetType: 'BackgroundJobLog',
          }),
        }),
      );
    });
  });

  describe('5. CacheService Fallback & Notifications Delivery / IDOR Guard', () => {
    it('operates seamlessly in memory when Redis is unavailable and enforces notification IDOR checks', async () => {
      const cache = new CacheService();
      expect(cache.isRedisConnected()).toBe(false);

      await cache.set('key:test', { count: 42 }, 60);
      expect(await cache.get<{ count: number }>('key:test')).toEqual({ count: 42 });

      const cachedValue = await cache.getOrSet('key:test', async () => ({ count: 99 }), 60);
      expect(cachedValue).toEqual({ count: 42 });

      await cache.del('key:test');
      expect(await cache.get('key:test')).toBeNull();
      await cache.onModuleDestroy();

      const emailAdapter = new EmailAdapter();
      const telegramAdapter = new TelegramAdapter();
      const mockPrisma = {
        notification: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'notif-other',
            userId: 'owner-user-id',
            status: 'UNREAD',
            readAt: null,
          }),
          update: jest.fn(),
        },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
      };
      const queueService = new QueueService(mockPrisma as unknown as PrismaService);
      const mockAudit = { log: jest.fn().mockResolvedValue(undefined) };

      const notificationsService = new NotificationsService(
        mockPrisma as unknown as PrismaService,
        emailAdapter,
        telegramAdapter,
        queueService,
        mockAudit as unknown as AuditService,
      );

      await expect(
        notificationsService.markAsRead('intruder-user-id', 'notif-other'),
      ).rejects.toThrow(ForbiddenException);

      const emailFallback = await emailAdapter.sendEmail({
        to: 'student@guap-demo.ru',
        subject: 'Тестовое уведомление ГУАП',
        textBody: 'Проверка локального фолбэка',
      });
      expect(emailFallback.delivered).toBe(true);
      expect(emailFallback.provider).toBe('console-fallback');

      const tgFallback = await telegramAdapter.sendMessage({
        chatId: '123456789',
        text: 'Тест Telegram фолбэка',
      });
      expect(tgFallback.delivered).toBe(true);
      expect(tgFallback.provider).toBe('noop-fallback');

      await queueService.onModuleDestroy();
    });
  });

  describe('6. NestJS DI Graph & Background Workers (Certificates & File Signature Quarantine)', () => {
    it('compiles all Integrations, Queues, Storage, Career, Market, Notifications & Workers modules cleanly', async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [
          PrismaModule,
          AuditModule,
          CacheModule,
          QueueModule,
          StorageModule,
          LaborMarketModule,
          CareerModule,
          NotificationsModule,
          WorkersModule,
        ],
      })
        .overrideProvider(PrismaService)
        .useValue({
          $connect: jest.fn(),
          $disconnect: jest.fn(),
          auditLog: { create: jest.fn().mockResolvedValue({}) },
        })
        .compile();

      expect(moduleRef.get(CacheService)).toBeDefined();
      expect(moduleRef.get(QueueService)).toBeDefined();
      expect(moduleRef.get(StorageService)).toBeDefined();
      expect(moduleRef.get(LaborMarketService)).toBeDefined();
      expect(moduleRef.get(CareerService)).toBeDefined();
      expect(moduleRef.get(NotificationsService)).toBeDefined();
      expect(moduleRef.get(CertificatesProcessor)).toBeDefined();
      expect(moduleRef.get(FileProcessingProcessor)).toBeDefined();

      await moduleRef.close();
    });

    it('quarantines uploaded file in FileProcessingProcessor when S3 header bytes fail magic-byte check', async () => {
      const updateMock = jest.fn().mockResolvedValue({});
      const mockPrisma = {
        fileAsset: {
          findUnique: jest.fn().mockResolvedValue({
            id: '66666666-6666-4666-8666-666666666666',
            ownerUserId: 'stu-1',
            bucket: 'career-nav-uploads',
            storageKey: 'assignment_attachment/stu-1/fake.pdf',
            mimeType: 'application/pdf',
            deletedAt: null,
          }),
          update: updateMock,
        },
      };
      const mockStorage = {
        fetchObjectHeaderBytes: jest
          .fn()
          .mockResolvedValue(Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01])), // ELF binary disguised as PDF
      };

      const processor = new FileProcessingProcessor(
        mockPrisma as unknown as PrismaService,
        mockStorage as unknown as StorageService,
      );

      const outcome = await processor.process({
        fileId: '66666666-6666-4666-8666-666666666666',
        ownerUserId: 'stu-1',
        bucket: 'career-nav-uploads',
        objectKey: 'assignment_attachment/stu-1/fake.pdf',
        mimeType: 'application/pdf',
      });

      expect(outcome.verified).toBe(false);
      expect(outcome.status).toBe('DELETED');
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'DELETED' }),
        }),
      );
    });
  });
});
