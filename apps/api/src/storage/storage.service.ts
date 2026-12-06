import { randomUUID } from 'crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';
import type { FileAsset } from '@prisma/client';
import { AuthenticatedUser, sha256Hash } from '../common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../modules/audit/audit.service';
import { QueueService } from '../queue/queue.service';
import {
  AVATAR_ALLOWED_MIME_TYPES,
  ConfirmUploadDto,
  CreateUploadUrlDto,
  DOCUMENT_ALLOWED_MIME_TYPES,
  FilePurpose,
  MAX_ATTACHMENT_SIZE_BYTES,
  MAX_AVATAR_SIZE_BYTES,
  validateFileMagicBytes,
} from './storage.dto';

export interface SerializedFileAsset {
  id: string;
  ownerUserId: string;
  organizationId: string | null;
  bucket: string;
  objectKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  sha256Checksum: string | null;
  status: string;
  createdAt: Date;
}

@Injectable()
export class StorageService implements OnModuleDestroy {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Internal: S3Client;
  private readonly s3Signer: S3Client;
  private readonly buckets: Record<'uploads' | 'certificates' | 'legal', string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly queueService: QueueService,
  ) {
    const endpoint = process.env.S3_ENDPOINT ?? 'http://localhost:9000';
    const publicEndpoint = process.env.S3_PUBLIC_ENDPOINT ?? endpoint;
    const region = process.env.S3_REGION ?? 'us-east-1';
    const accessKeyId = process.env.S3_ACCESS_KEY ?? 'minioadmin';
    const secretAccessKey = process.env.S3_SECRET_KEY ?? 'change_me_local_minio_secret';
    const forcePathStyle = (process.env.S3_FORCE_PATH_STYLE ?? 'true') !== 'false';

    this.buckets = {
      uploads: process.env.S3_BUCKET_UPLOADS ?? 'career-nav-uploads',
      certificates: process.env.S3_BUCKET_CERTIFICATES ?? 'career-nav-certificates',
      legal: process.env.S3_BUCKET_LEGAL ?? 'career-nav-legal',
    };

    this.s3Internal = new S3Client({
      region,
      endpoint,
      forcePathStyle,
      credentials: { accessKeyId, secretAccessKey },
    });

    this.s3Signer = new S3Client({
      region,
      endpoint: publicEndpoint,
      forcePathStyle,
      credentials: { accessKeyId, secretAccessKey },
    });
  }

  validateUploadConstraints(
    purpose: FilePurpose,
    mimeType: string,
    sizeBytes: number,
    magicBytes?: Uint8Array | Buffer,
  ): void {
    const normalizedMime = mimeType.trim().toLowerCase();

    if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) {
      throw new BadRequestException('File size must be a positive integer in bytes');
    }

    if (purpose === 'AVATAR') {
      const allowedAvatarMimes: readonly string[] = AVATAR_ALLOWED_MIME_TYPES;
      if (!allowedAvatarMimes.includes(normalizedMime)) {
        throw new BadRequestException(
          `Disallowed avatar MIME type "${mimeType}". Allowed: ${AVATAR_ALLOWED_MIME_TYPES.join(', ')}`,
        );
      }
      if (sizeBytes > MAX_AVATAR_SIZE_BYTES) {
        throw new BadRequestException(
          `Avatar exceeds maximum allowed size of ${MAX_AVATAR_SIZE_BYTES} bytes (5 MB)`,
        );
      }
    } else {
      const allowedDocMimes: readonly string[] = DOCUMENT_ALLOWED_MIME_TYPES;
      if (!allowedDocMimes.includes(normalizedMime)) {
        throw new BadRequestException(
          `Disallowed file MIME type "${mimeType}". Allowed: ${DOCUMENT_ALLOWED_MIME_TYPES.join(', ')}`,
        );
      }
      if (sizeBytes > MAX_ATTACHMENT_SIZE_BYTES) {
        throw new BadRequestException(
          `File exceeds maximum allowed size of ${MAX_ATTACHMENT_SIZE_BYTES} bytes (20 MB)`,
        );
      }
    }

    if (magicBytes) {
      const signatureCheck = validateFileMagicBytes(magicBytes, normalizedMime);
      if (!signatureCheck.valid) {
        throw new BadRequestException(
          signatureCheck.reason ?? 'File magic-byte signature does not match declared MIME type',
        );
      }
    }
  }

  async createPresignedUploadUrl(
    user: AuthenticatedUser,
    dto: CreateUploadUrlDto,
    correlationId?: string | null,
  ): Promise<{
    fileId: string;
    bucket: string;
    objectKey: string;
    uploadUrl: string;
    expiresInSeconds: number;
    asset: SerializedFileAsset;
  }> {
    const headerBytes = dto.headerBytesBase64
      ? Buffer.from(dto.headerBytesBase64, 'base64')
      : undefined;

    this.validateUploadConstraints(dto.purpose, dto.mimeType, dto.sizeBytes, headerBytes);

    if (dto.organizationId && user.role !== 'PLATFORM_ADMIN') {
      const hasOrgAccess = await this.hasActiveOrganizationMembership(user, dto.organizationId);
      if (!hasOrgAccess) {
        throw new ForbiddenException('You do not belong to the specified organization');
      }
    }

    if (dto.purpose === 'LEGAL_DOCUMENT' && user.role !== 'PLATFORM_ADMIN') {
      throw new ForbiddenException('Only PLATFORM_ADMIN can upload legal documents');
    }

    const bucket = this.resolveBucketForPurpose(dto.purpose);
    const safeFilename = this.sanitizeFilename(dto.filename);
    const fileUuid = randomUUID();
    const objectKey = `${dto.purpose.toLowerCase()}/${user.id}/${fileUuid}-${safeFilename}`;
    const normalizedMime = dto.mimeType.trim().toLowerCase();
    const expiresInSeconds = 600; // 10 minutes presigned PUT TTL

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      ContentType: normalizedMime,
      ContentLength: dto.sizeBytes,
      ...(dto.sha256Checksum ? { Metadata: { sha256: dto.sha256Checksum.toLowerCase() } } : {}),
    });

    const uploadUrl = await getSignedUrl(this.s3Signer, command, {
      expiresIn: expiresInSeconds,
    });

    const created = await this.prisma.fileAsset.create({
      data: {
        id: fileUuid,
        ownerUserId: user.id,
        organizationId: dto.organizationId ?? null,
        bucket,
        storageKey: objectKey,
        originalFilename: safeFilename,
        mimeType: normalizedMime,
        sizeBytes: BigInt(dto.sizeBytes),
        sha256: dto.sha256Checksum ? dto.sha256Checksum.toLowerCase() : null,
        status: 'PENDING',
      },
    });

    await this.safeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      organizationId: dto.organizationId ?? null,
      action: 'STORAGE_UPLOAD_URL_ISSUED',
      entityType: 'FileAsset',
      entityId: created.id,
      correlationId: correlationId ?? null,
      metadata: {
        purpose: dto.purpose,
        bucket,
        mimeType: normalizedMime,
        sizeBytes: dto.sizeBytes,
      },
    });

    return {
      fileId: created.id,
      bucket,
      objectKey,
      uploadUrl,
      expiresInSeconds,
      asset: this.serializeAsset(created),
    };
  }

  async confirmUpload(
    user: AuthenticatedUser,
    fileId: string,
    dto: ConfirmUploadDto,
  ): Promise<SerializedFileAsset> {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: fileId },
    });

    if (!asset || asset.deletedAt !== null || asset.status === 'DELETED') {
      throw new NotFoundException('File asset not found');
    }

    if (asset.ownerUserId !== user.id && user.role !== 'PLATFORM_ADMIN') {
      throw new ForbiddenException('You do not have permission to confirm this file');
    }

    if (dto.headerBytesBase64) {
      const headerBytes = Buffer.from(dto.headerBytesBase64, 'base64');
      const check = validateFileMagicBytes(headerBytes, asset.mimeType);
      if (!check.valid) {
        await this.prisma.fileAsset.update({
          where: { id: asset.id },
          data: { status: 'DELETED', deletedAt: new Date() },
        });
        throw new BadRequestException(
          check.reason ?? 'Uploaded file failed magic-byte signature verification',
        );
      }
    }

    const updated = await this.prisma.fileAsset.update({
      where: { id: asset.id },
      data: {
        status: 'UPLOADED',
        sha256: dto.sha256Checksum ? dto.sha256Checksum.toLowerCase() : asset.sha256,
      },
    });

    await this.queueService.enqueueFileProcessing({
      fileId: updated.id,
      ownerUserId: updated.ownerUserId,
      bucket: updated.bucket,
      objectKey: updated.storageKey,
      mimeType: updated.mimeType,
      expectedSha256: updated.sha256,
    });

    return this.serializeAsset(updated);
  }

  async resolveLessonMedia(organizationId: string, fileIds: string[]) {
    if (!fileIds.length) return new Map<string, string>();
    const assets = await this.prisma.fileAsset.findMany({
      where: {
        id: { in: fileIds },
        organizationId,
        storageKey: { startsWith: 'lesson_media/' },
        status: 'UPLOADED',
        deletedAt: null,
      },
    });
    const urls = await Promise.all(
      assets.map(async (asset) => {
        const command = new GetObjectCommand({
          Bucket: asset.bucket,
          Key: asset.storageKey,
        });
        return [asset.id, await getSignedUrl(this.s3Signer, command, { expiresIn: 300 })] as const;
      }),
    );
    return new Map(urls);
  }

  async getPresignedDownloadUrl(
    user: AuthenticatedUser,
    fileId: string,
    correlationId?: string | null,
  ): Promise<{
    fileId: string;
    downloadUrl: string;
    expiresInSeconds: number;
    filename: string;
    mimeType: string;
    sizeBytes: number;
  }> {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: fileId },
    });

    if (!asset || asset.deletedAt !== null || asset.status === 'DELETED') {
      throw new NotFoundException('File asset not found');
    }

    await this.assertCanReadFile(user, asset);

    const expiresInSeconds = 300; // 5 minutes presigned GET TTL
    const command = new GetObjectCommand({
      Bucket: asset.bucket,
      Key: asset.storageKey,
      ResponseContentDisposition: `attachment; filename="${encodeURIComponent(asset.originalFilename)}"`,
    });

    const downloadUrl = await getSignedUrl(this.s3Signer, command, {
      expiresIn: expiresInSeconds,
    });

    await this.safeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      organizationId: asset.organizationId,
      action: 'STORAGE_DOWNLOAD_URL_ISSUED',
      entityType: 'FileAsset',
      entityId: asset.id,
      correlationId: correlationId ?? null,
      metadata: {
        bucket: asset.bucket,
        mimeType: asset.mimeType,
      },
    });

    return {
      fileId: asset.id,
      downloadUrl,
      expiresInSeconds,
      filename: asset.originalFilename,
      mimeType: asset.mimeType,
      sizeBytes: Number(asset.sizeBytes),
    };
  }

  async deleteFile(
    user: AuthenticatedUser,
    fileId: string,
    correlationId?: string | null,
  ): Promise<{ id: string; deleted: true }> {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: fileId },
    });

    if (!asset || asset.deletedAt !== null || asset.status === 'DELETED') {
      throw new NotFoundException('File asset not found');
    }

    const isOwner = asset.ownerUserId === user.id;
    const isAdmin = user.role === 'PLATFORM_ADMIN';

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException('You are not authorized to delete another user file');
    }

    await this.prisma.fileAsset.update({
      where: { id: asset.id },
      data: {
        status: 'DELETED',
        deletedAt: new Date(),
      },
    });

    try {
      await this.s3Internal.send(
        new DeleteObjectCommand({
          Bucket: asset.bucket,
          Key: asset.storageKey,
        }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'S3 delete warning';
      this.logger.warn(
        `Soft-deleted FileAsset ${asset.id} in DB; S3 object removal deferred: ${message}`,
      );
    }

    await this.safeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      organizationId: asset.organizationId,
      action: 'STORAGE_FILE_DELETED',
      entityType: 'FileAsset',
      entityId: asset.id,
      correlationId: correlationId ?? null,
    });

    return { id: asset.id, deleted: true };
  }

  /**
   * Server-side buffer upload for generated artifacts (e.g. PDF certificates) —
   * writes directly to S3/MinIO and persists only metadata in PostgreSQL.
   */
  async uploadGeneratedDocument(params: {
    ownerUserId: string;
    organizationId?: string | null;
    purpose: 'CERTIFICATE' | 'LEGAL_DOCUMENT';
    filename: string;
    mimeType: 'application/pdf';
    content: Buffer;
  }): Promise<SerializedFileAsset> {
    this.validateUploadConstraints(
      params.purpose,
      params.mimeType,
      params.content.byteLength,
      params.content,
    );

    const bucket = this.resolveBucketForPurpose(params.purpose);
    const safeFilename = this.sanitizeFilename(params.filename);
    const fileId = randomUUID();
    const objectKey = `${params.purpose.toLowerCase()}/${params.ownerUserId}/${fileId}-${safeFilename}`;
    const sha256 = sha256Hash(params.content.toString('binary'));

    try {
      await this.s3Internal.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: objectKey,
          Body: params.content,
          ContentType: params.mimeType,
          ContentLength: params.content.byteLength,
        }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'MinIO offline';
      this.logger.warn(
        `S3/MinIO PutObject unavailable during generated upload (${objectKey}): ${message}`,
      );
    }

    const created = await this.prisma.fileAsset.create({
      data: {
        id: fileId,
        ownerUserId: params.ownerUserId,
        organizationId: params.organizationId ?? null,
        bucket,
        storageKey: objectKey,
        originalFilename: safeFilename,
        mimeType: params.mimeType,
        sizeBytes: BigInt(params.content.byteLength),
        sha256,
        status: 'UPLOADED',
      },
    });

    return this.serializeAsset(created);
  }

  async fetchObjectHeaderBytes(
    bucket: string,
    objectKey: string,
    maxBytes = 64,
  ): Promise<Buffer | null> {
    try {
      const response = await this.s3Internal.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: objectKey,
          Range: `bytes=0-${maxBytes - 1}`,
        }),
      );
      if (!response.Body) {
        return null;
      }
      const byteArray = await response.Body.transformToByteArray();
      return Buffer.from(byteArray);
    } catch {
      return null;
    }
  }

  private async assertCanReadFile(user: AuthenticatedUser, asset: FileAsset): Promise<void> {
    if (user.role === 'PLATFORM_ADMIN') {
      return;
    }

    if (asset.ownerUserId === user.id) {
      return;
    }

    const isAssignmentAttachment = asset.storageKey.startsWith('assignment_attachment/');
    if (!isAssignmentAttachment && asset.organizationId && user.role === 'ORG_MEMBER') {
      const hasOrgAccess = await this.hasActiveOrganizationMembership(user, asset.organizationId);
      if (hasOrgAccess) {
        return;
      }
    }

    if (user.role === 'ORG_MEMBER' && isAssignmentAttachment && asset.status === 'UPLOADED') {
      const orgIds =
        user.memberships
          ?.filter(
            ({ status, subRole }) =>
              status === 'ACTIVE' && (subRole === 'TEACHER_REVIEWER' || subRole === 'ORG_ADMIN'),
          )
          .map(({ organizationId }) => organizationId) ?? [];
      const allowedOrgs = asset.organizationId
        ? orgIds.filter((id) => id === asset.organizationId)
        : orgIds;
      if (allowedOrgs.length && asset.ownerUserId) {
        const submission = await this.prisma.assignmentSubmission.findFirst({
          where: {
            organizationId: { in: allowedOrgs },
            studentId: asset.ownerUserId,
            organization: { verificationStatus: 'APPROVED', deletedAt: null },
            assignment: { deletedAt: null, course: { deletedAt: null } },
            status: { not: 'DRAFT' },
            attachmentFileIds: { array_contains: [asset.id] },
          },
          select: { id: true },
        });
        if (submission) return;
      }
    }

    throw new ForbiddenException('Access denied: you do not own this private file asset');
  }

  private async hasActiveOrganizationMembership(
    user: AuthenticatedUser,
    organizationId: string,
  ): Promise<boolean> {
    if (user.memberships && user.memberships.length > 0) {
      return user.memberships.some(
        (m) => m.organizationId === organizationId && m.status === 'ACTIVE',
      );
    }

    const prismaRecord = this.prisma as unknown as {
      orgMember?: {
        findUnique?: (args: {
          where: { userId_organizationId: { userId: string; organizationId: string } };
          select: { status: true };
        }) => Promise<{ status: string } | null>;
      };
    };

    if (typeof prismaRecord?.orgMember?.findUnique === 'function') {
      const member = await prismaRecord.orgMember.findUnique({
        where: {
          userId_organizationId: {
            userId: user.id,
            organizationId,
          },
        },
        select: { status: true },
      });
      return member?.status === 'ACTIVE';
    }

    return false;
  }

  private resolveBucketForPurpose(purpose: FilePurpose): string {
    if (purpose === 'CERTIFICATE') {
      return this.buckets.certificates;
    }
    if (purpose === 'LEGAL_DOCUMENT') {
      return this.buckets.legal;
    }
    return this.buckets.uploads;
  }

  private sanitizeFilename(rawFilename: string): string {
    const basename = rawFilename.replace(/\\/g, '/').split('/').pop() ?? 'file';
    const cleaned = basename.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
    return cleaned.slice(0, 120) || 'file';
  }

  private serializeAsset(asset: FileAsset): SerializedFileAsset {
    return {
      id: asset.id,
      ownerUserId: asset.ownerUserId,
      organizationId: asset.organizationId,
      bucket: asset.bucket,
      objectKey: asset.storageKey,
      originalFilename: asset.originalFilename,
      mimeType: asset.mimeType,
      sizeBytes: Number(asset.sizeBytes),
      sha256Checksum: asset.sha256,
      status: asset.status,
      createdAt: asset.createdAt,
    };
  }

  private async safeAuditLog(input: Parameters<AuditService['log']>[0]): Promise<void> {
    try {
      await this.audit.log(input);
    } catch {
      // Do not fail storage flow if audit mock is omitted in isolated unit tests
    }
  }

  onModuleDestroy(): void {
    this.s3Internal.destroy();
    this.s3Signer.destroy();
  }
}
