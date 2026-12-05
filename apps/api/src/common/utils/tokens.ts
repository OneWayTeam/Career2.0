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

/**
 * Lightweight zero-dependency HTTP Cookie header parser.
 */
export function parseCookies(cookieHeader: string | string[] | undefined): Record<string, string> {
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  if (!raw) {
    return {};
  }

  const cookies: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = part.slice(0, eqIndex).trim();
    const value = part.slice(eqIndex + 1).trim();
    if (!name) {
      continue;
    }
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

export function getCookieValue(
  cookieHeader: string | string[] | undefined,
  cookieName: string,
): string | null {
  const cookies = parseCookies(cookieHeader);
  const val = cookies[cookieName];
  return val && val.length > 0 ? val : null;
}
