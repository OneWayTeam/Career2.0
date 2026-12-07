import { redactAiSecrets } from '../admin.service';

describe('redactAiSecrets', () => {
  it('redacts Bearer tokens, OpenAI keys, Google AIza keys, and key-value secrets', () => {
    const input =
      'HTTP 401 Authorization: Bearer sk-secret12345; Gemini AIzaSecretKey98765; api_key=abc123; token=tok_999; secret: my_secret_val';
    const output = redactAiSecrets(input);

    expect(output).toContain('[REDACTED]');
    expect(output).not.toContain('sk-secret12345');
    expect(output).not.toContain('Bearer ');
    expect(output).not.toContain('AIzaSecretKey98765');
    expect(output).not.toContain('abc123');
    expect(output).not.toContain('tok_999');
    expect(output).not.toContain('my_secret_val');
  });

  it('redacts query parameter keys and configured ENV secret values', () => {
    const prevKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'custom-nonstandard-env-secret-value';
    try {
      const input =
        'GET https://example.test/v1?key=raw_query_key_123&x=1 failed with custom-nonstandard-env-secret-value';
      const output = redactAiSecrets(input);

      expect(output).not.toContain('raw_query_key_123');
      expect(output).not.toContain('custom-nonstandard-env-secret-value');
      expect(output).toContain('[REDACTED]');
    } finally {
      if (prevKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevKey;
    }
  });

  it('preserves benign diagnostic text without secrets', () => {
    const benign = 'Upstream timeout after 25000ms on model gpt-4o-mini';
    expect(redactAiSecrets(benign)).toBe(benign);
  });
});
