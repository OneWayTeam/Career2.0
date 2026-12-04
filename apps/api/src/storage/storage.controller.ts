import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  RequestWithUser,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../common';
import {
  ConfirmUploadDto,
  confirmUploadSchema,
  CreateUploadUrlDto,
  createUploadUrlSchema,
} from './storage.dto';
import { StorageService } from './storage.service';

@Controller('storage')
@UseGuards(RolesGuard)
@Roles('STUDENT', 'PARENT', 'ORG_MEMBER', 'PLATFORM_ADMIN')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('upload-url')
  async createUploadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createUploadUrlSchema)) dto: CreateUploadUrlDto,
    @Req() req: RequestWithUser,
  ) {
    return this.storageService.createPresignedUploadUrl(user, dto, req.correlationId ?? null);
  }

  @Post('files/:id/confirm')
  async confirmUpload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) fileId: string,
    @Body(new ZodValidationPipe(confirmUploadSchema)) dto: ConfirmUploadDto,
  ) {
    return this.storageService.confirmUpload(user, fileId, dto);
  }

  @Get('files/:id/download-url')
  async getDownloadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) fileId: string,
    @Req() req: RequestWithUser,
  ) {
    return this.storageService.getPresignedDownloadUrl(user, fileId, req.correlationId ?? null);
  }

  @Delete('files/:id')
  async deleteFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) fileId: string,
    @Req() req: RequestWithUser,
  ) {
    return this.storageService.deleteFile(user, fileId, req.correlationId ?? null);
  }
}
