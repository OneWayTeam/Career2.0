import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const DEV_FALLBACK_MFA_KEY = 'dev-only-mfa-encryption-key-do-not-use-in-production';

function resolveMfaAesKey(rawKey?: string): Buffer {
  const candidate = (rawKey ?? process.env.MFA_ENCRYPTION_KEY ?? '').trim();
  if (/^[0-9a-f]{64}$/i.test(candidate)) {
    return Buffer.from(candidate, 'hex');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('MFA_ENCRYPTION_KEY must be a 64-character hex string in production');
  }
  const seed = candidate.length > 0 ? candidate : DEV_FALLBACK_MFA_KEY;
  return createHash('sha256').update(seed).digest();
}

export function generateBase32Secret(byteLength = 20): string {
  const bytes = randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31] ?? 'A';
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31] ?? 'A';
  }
  return output;
}

export function decodeBase32(encoded: string): Buffer {
  const clean = encoded
    .trim()
    .toUpperCase()
    .replace(/=+$/g, '')
    .replace(/[^A-Z2-7]/g, '');

  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      continue;
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(out);
}

/**
 * Generates an RFC 6238 TOTP code (HMAC-SHA1, 30s period, 6 digits).
 */
export function generateTotpCode(
  secretBase32: string,
  timestampMs: number = Date.now(),
  stepSeconds = 30,
  digits = 6,
): string {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x1_0000_0000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = createHmac('sha1', key).update(counterBuf).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);

  const otp = binary % 10 ** digits;
  return otp.toString().padStart(digits, '0');
}

/**
 * Verifies a 6-digit RFC 6238 TOTP code within ±window steps (default ±1 = ±30s).
 */
export function verifyTotpCode(
  secretBase32: string,
  code: string,
  options: { window?: number; timestampMs?: number; stepSeconds?: number } = {},
): boolean {
  const normalized = code.trim();
  if (!/^\d{6}$/.test(normalized)) {
    return false;
  }

  const window = options.window ?? 1;
  const stepSeconds = options.stepSeconds ?? 30;
  const timestampMs = options.timestampMs ?? Date.now();
  const providedBuf = Buffer.from(normalized, 'utf8');

  for (let delta = -window; delta <= window; delta += 1) {
    const candidate = generateTotpCode(
      secretBase32,
      timestampMs + delta * stepSeconds * 1000,
      stepSeconds,
      6,
    );
    const candidateBuf = Buffer.from(candidate, 'utf8');
    if (candidateBuf.length === providedBuf.length && timingSafeEqual(candidateBuf, providedBuf)) {
      return true;
    }
  }

  return false;
}

export function encryptMfaSecret(
  plaintextSecret: string,
  encryptionKeyRaw?: string,
): { secretEncrypted: string; iv: string; authTag: string } {
  const key = resolveMfaAesKey(encryptionKeyRaw);
  const ivBuf = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, ivBuf);
  const encrypted = Buffer.concat([cipher.update(plaintextSecret, 'utf8'), cipher.final()]);
  const authTagBuf = cipher.getAuthTag();

  return {
    secretEncrypted: encrypted.toString('base64'),
    iv: ivBuf.toString('hex'),
    authTag: authTagBuf.toString('hex'),
  };
}

export function decryptMfaSecret(
  payload: { secretEncrypted: string; iv: string; authTag: string },
  encryptionKeyRaw?: string,
): string {
  const key = resolveMfaAesKey(encryptionKeyRaw);
  const ivBuf = Buffer.from(payload.iv, 'hex');
  const authTagBuf = Buffer.from(payload.authTag, 'hex');
  const decipher = createDecipheriv('aes-256-gcm', key, ivBuf);
  decipher.setAuthTag(authTagBuf);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.secretEncrypted, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
