import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { FileProcessingJobPayload } from '../queue/queue.constants';
import { validateFileMagicBytes } from '../storage/storage.dto';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class FileProcessingProcessor {
  private readonly logger = new Logger(FileProcessingProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async process(payload: FileProcessingJobPayload): Promise<{
    fileId: string;
    verified: boolean;
    status: 'UPLOADED' | 'DELETED';
  }> {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: payload.fileId },
    });

    if (!asset || asset.deletedAt !== null) {
      return {
        fileId: payload.fileId,
        verified: false,
        status: 'DELETED',
      };
    }

    const headerBytes = await this.storage.fetchObjectHeaderBytes(asset.bucket, asset.storageKey);

    if (headerBytes) {
      const check = validateFileMagicBytes(headerBytes, asset.mimeType);
      if (!check.valid) {
        this.logger.warn(
          `Quarantining FileAsset ${asset.id}: signature mismatch (${check.detectedSignature})`,
        );
        await this.prisma.fileAsset.update({
          where: { id: asset.id },
          data: {
            status: 'DELETED',
            deletedAt: new Date(),
          },
        });

        return {
          fileId: asset.id,
          verified: false,
          status: 'DELETED',
        };
      }
    }

    await this.prisma.fileAsset.update({
      where: { id: asset.id },
      data: { status: 'UPLOADED' },
    });

    return {
      fileId: asset.id,
      verified: true,
      status: 'UPLOADED',
    };
  }
}
