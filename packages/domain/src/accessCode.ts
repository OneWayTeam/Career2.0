export const ACCESS_CODE_PATTERN = /^[A-Z0-9]{6,8}$/;

const ACCESS_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeAccessCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidAccessCode(raw: string): boolean {
  return ACCESS_CODE_PATTERN.test(normalizeAccessCode(raw));
}

export function generateAccessCode(
  length: 6 | 7 | 8 = 8,
  randomFn: () => number = Math.random,
): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(randomFn() * ACCESS_CODE_ALPHABET.length);
    const char = ACCESS_CODE_ALPHABET[idx] ?? 'A';
    code += char;
  }
  return code;
}
