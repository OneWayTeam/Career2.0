import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../modules/notifications/notifications.service';
import { CertificateJobPayload } from '../queue/queue.constants';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class CertificatesProcessor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly notifications: NotificationsService,
  ) {}

  async process(payload: CertificateJobPayload): Promise<{
    certificateId: string;
    pdfFileId: string;
  }> {
    const certificate = await this.prisma.certificate.findUnique({
      where: { id: payload.certificateId },
      include: {
        course: { select: { title: true } },
        organization: { select: { shortName: true } },
        student: {
          include: {
            user: { select: { fullName: true } },
          },
        },
      },
    });

    if (!certificate) {
      throw new Error(`Certificate ${payload.certificateId} not found`);
    }

    if (certificate.pdfFileId) {
      return {
        certificateId: certificate.id,
        pdfFileId: certificate.pdfFileId,
      };
    }

    const pdfBuffer = this.buildMinimalPdfDocument({
      certificateNumber: certificate.certificateNumber,
      studentName: certificate.student.user.fullName,
      courseTitle: certificate.course.title,
      orgShortName: certificate.organization.shortName,
      issuedAtIso: certificate.issuedAt.toISOString().slice(0, 10),
    });

    const uploadedAsset = await this.storage.uploadGeneratedDocument({
      ownerUserId: certificate.studentId,
      organizationId: certificate.organizationId,
      purpose: 'CERTIFICATE',
      filename: `certificate-${certificate.certificateNumber}.pdf`,
      mimeType: 'application/pdf',
      content: pdfBuffer,
    });

    await this.prisma.certificate.update({
      where: { id: certificate.id },
      data: {
        pdfFileId: uploadedAsset.id,
      },
    });

    await this.notifications.createNotificationAndEnqueue({
      userId: certificate.studentId,
      category: 'LEARNING',
      title: 'Сертификат профпробы готов',
      body: `Сертификат № ${certificate.certificateNumber} по курсу «${certificate.course.title}» сформирован и доступен для скачивания.`,
      deepLink: `/student/achievements`,
      correlationId: payload.correlationId,
    });

    return {
      certificateId: certificate.id,
      pdfFileId: uploadedAsset.id,
    };
  }

  private buildMinimalPdfDocument(info: {
    certificateNumber: string;
    studentName: string;
    courseTitle: string;
    orgShortName: string;
    issuedAtIso: string;
  }): Buffer {
    const safeAsciiText =
      `Career Navigator GUAP Certificate #${info.certificateNumber} | Issued ${info.issuedAtIso}`.replace(
        /[()\\]/g,
        '',
      );
    const pdfLines = [
      '%PDF-1.4',
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
      '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
      '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >> endobj',
      `4 0 obj << /Length ${safeAsciiText.length + 34} >> stream`,
      `BT /F1 14 Tf 50 750 Td (${safeAsciiText}) Tj ET`,
      'endstream endobj',
      'xref',
      '0 5',
      '0000000000 65535 f ',
      'trailer << /Root 1 0 R /Size 5 >>',
      '%%EOF',
      '',
    ].join('\n');

    return Buffer.from(pdfLines, 'utf8');
  }
}
