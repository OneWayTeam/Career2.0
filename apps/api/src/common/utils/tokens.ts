import { createHash, randomBytes } from 'node:crypto';

/**
 * Computes a lowercase hex-encoded SHA-256 hash (64 chars).
 * Used for storing refresh tokens, verification tokens, and IP hashes safely in DB.
 */
export function sha256Hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * Generates a cryptographically secure URL-safe opaque token.
 */
export function generateOpaqueToken(bytes = 48): string {
  return randomBytes(bytes).toString('base64url');
}
