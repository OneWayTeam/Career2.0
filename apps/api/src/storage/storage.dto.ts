import { z } from 'zod';

export const FILE_PURPOSES = [
  'AVATAR',
  'ASSIGNMENT_ATTACHMENT',
  'ADMISSION_DOCUMENT',
  'ORG_AUTHORITY_DOCUMENT',
  'CERTIFICATE',
  'LEGAL_DOCUMENT',
  'LESSON_MEDIA',
] as const;

export type FilePurpose = (typeof FILE_PURPOSES)[number];

export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ATTACHMENT_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

export const AVATAR_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const DOCUMENT_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'application/zip',
] as const;

export type AllowedMimeType = (typeof DOCUMENT_ALLOWED_MIME_TYPES)[number];

export const createUploadUrlSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(128),
  sizeBytes: z.number().int().positive(),
  purpose: z.enum(FILE_PURPOSES).default('ASSIGNMENT_ATTACHMENT'),
  sha256Checksum: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{64}$/, 'sha256Checksum must be a 64-character hex SHA-256 digest')
    .optional(),
  organizationId: z.string().uuid().optional(),
  headerBytesBase64: z.string().max(512).optional(),
});

export type CreateUploadUrlDto = z.infer<typeof createUploadUrlSchema>;

export const confirmUploadSchema = z.object({
  sha256Checksum: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{64}$/, 'sha256Checksum must be a 64-character hex SHA-256 digest')
    .optional(),
  headerBytesBase64: z.string().max(512).optional(),
});

export type ConfirmUploadDto = z.infer<typeof confirmUploadSchema>;

export interface MagicByteValidationResult {
  valid: boolean;
  detectedSignature: string;
  reason?: string;
}

function startsWithBytes(buf: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (buf.length < offset + signature.length) {
    return false;
  }
  for (let i = 0; i < signature.length; i += 1) {
    if (buf[offset + i] !== signature[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Validates actual file header magic bytes against the declared MIME type
 * and explicitly blocks disguised executables/scripts (PE/MZ, ELF, Mach-O, Shebang, HTML/JS).
 */
export function validateFileMagicBytes(
  bytes: Uint8Array | Buffer,
  declaredMimeType: string,
): MagicByteValidationResult {
  const normalizedMime = declaredMimeType.trim().toLowerCase();

  if (!bytes || bytes.length < 4) {
    return {
      valid: false,
      detectedSignature: 'EMPTY_OR_TRUNCATED',
      reason: 'File header must contain at least 4 bytes for signature verification',
    };
  }

  // 1. Block known executable & active-script signatures regardless of declared MIME
  if (startsWithBytes(bytes, [0x4d, 0x5a])) {
    return {
      valid: false,
      detectedSignature: 'EXECUTABLE_PE_MZ',
      reason: 'Disguised Windows PE/MZ executable is forbidden',
    };
  }

  if (startsWithBytes(bytes, [0x7f, 0x45, 0x4c, 0x46])) {
    return {
      valid: false,
      detectedSignature: 'EXECUTABLE_ELF',
      reason: 'Disguised Linux ELF binary is forbidden',
    };
  }

  if (
    startsWithBytes(bytes, [0xfe, 0xed, 0xfa, 0xce]) ||
    startsWithBytes(bytes, [0xfe, 0xed, 0xfa, 0xcf]) ||
    startsWithBytes(bytes, [0xcf, 0xfa, 0xed, 0xfe]) ||
    startsWithBytes(bytes, [0xce, 0xfa, 0xed, 0xfe])
  ) {
    return {
      valid: false,
      detectedSignature: 'EXECUTABLE_MACHO',
      reason: 'Disguised Mach-O binary is forbidden',
    };
  }

  if (startsWithBytes(bytes, [0x23, 0x21])) {
    return {
      valid: false,
      detectedSignature: 'SCRIPT_SHEBANG',
      reason: 'Executable shell script (#!) is forbidden',
    };
  }

  const asciiPrefix = Buffer.from(bytes.slice(0, Math.min(bytes.length, 64)))
    .toString('utf8')
    .trimStart()
    .toLowerCase();

  if (
    asciiPrefix.startsWith('<script') ||
    asciiPrefix.startsWith('<!doctype html') ||
    asciiPrefix.startsWith('<html') ||
    asciiPrefix.startsWith('<svg')
  ) {
    return {
      valid: false,
      detectedSignature: 'ACTIVE_HTML_OR_SVG',
      reason: 'Active HTML/SVG/script content is forbidden due to XSS risk',
    };
  }

  // 2. Match exact magic-byte signature for each allowed MIME type
  switch (normalizedMime) {
    case 'application/pdf': {
      if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
        return { valid: true, detectedSignature: 'PDF' };
      }
      return {
        valid: false,
        detectedSignature: 'MISMATCH',
        reason: 'File header does not match %PDF- signature',
      };
    }

    case 'image/png': {
      if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
        return { valid: true, detectedSignature: 'PNG' };
      }
      return {
        valid: false,
        detectedSignature: 'MISMATCH',
        reason: 'File header does not match PNG signature',
      };
    }

    case 'image/jpeg': {
      if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
        return { valid: true, detectedSignature: 'JPEG' };
      }
      return {
        valid: false,
        detectedSignature: 'MISMATCH',
        reason: 'File header does not match JPEG FF D8 FF signature',
      };
    }

    case 'image/webp': {
      if (
        startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
        startsWithBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8)
      ) {
        return { valid: true, detectedSignature: 'WEBP' };
      }
      return {
        valid: false,
        detectedSignature: 'MISMATCH',
        reason: 'File header does not match RIFF/WEBP signature',
      };
    }

    case 'application/zip': {
      if (
        startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
        startsWithBytes(bytes, [0x50, 0x4b, 0x05, 0x06])
      ) {
        return { valid: true, detectedSignature: 'ZIP' };
      }
      return {
        valid: false,
        detectedSignature: 'MISMATCH',
        reason: 'File header does not match PK ZIP signature',
      };
    }

    case 'text/plain': {
      const sampleLength = Math.min(bytes.length, 512);
      for (let i = 0; i < sampleLength; i += 1) {
        if (bytes[i] === 0x00) {
          return {
            valid: false,
            detectedSignature: 'BINARY_NULL_BYTE',
            reason: 'Binary null byte detected in declared text/plain upload',
          };
        }
      }
      return { valid: true, detectedSignature: 'UTF8_TEXT' };
    }

    default:
      return {
        valid: false,
        detectedSignature: 'UNSUPPORTED_MIME',
        reason: `MIME type "${declaredMimeType}" is not in the storage allowlist`,
      };
  }
}
