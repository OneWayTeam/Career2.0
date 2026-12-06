import { z } from 'zod';
import { apiClient } from './apiClient';

const uploadUrl = z.object({ fileId: z.string().uuid(), uploadUrl: z.string().url() });
const downloadUrl = z.object({ downloadUrl: z.string().url() });
const uploadedFile = z.object({
  fileId: z.string().uuid(),
  name: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int(),
});

function encodeBase64(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export const storageRepository = {
  async lessonFileUrl(fileId: string, signal?: AbortSignal) {
    const file = await apiClient.request(
      `/storage/files/${encodeURIComponent(fileId)}/download-url`,
      downloadUrl,
      { signal },
    );
    return file.downloadUrl;
  },
  async uploadLessonFile(file: File, organizationId: string) {
    if (!file.size) throw new Error('Файл пустой.');
    if (file.size > 20 * 1024 * 1024) throw new Error('Размер файла не должен превышать 20 МБ.');
    if (
      ![
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
        'text/plain',
        'application/zip',
      ].includes(file.type)
    ) {
      throw new Error('Формат файла не поддерживается.');
    }
    const headerBytes = encodeBase64(new Uint8Array(await file.slice(0, 64).arrayBuffer()));
    const signed = await apiClient.request('/storage/upload-url', uploadUrl, {
      method: 'POST',
      body: {
        filename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        purpose: 'LESSON_MEDIA',
        organizationId,
        headerBytesBase64: headerBytes,
      },
    });
    const response = await fetch(signed.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });
    if (!response.ok) throw new Error('Не удалось загрузить файл в хранилище.');
    await apiClient.request(`/storage/files/${signed.fileId}/confirm`, z.unknown(), {
      method: 'POST',
      body: { headerBytesBase64: headerBytes },
    });
    return uploadedFile.parse({
      fileId: signed.fileId,
      name: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });
  },
};
