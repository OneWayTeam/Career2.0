import { z } from 'zod';

const DEV_DEFAULT_JWT_ACCESS_SECRET = 'dev-only-jwt-access-secret-do-not-use-in-production-32ch';
const DEV_DEFAULT_JWT_REFRESH_SECRET = 'dev-only-jwt-refresh-secret-do-not-use-in-production-32ch';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_HOST: z.string().default('0.0.0.0'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    API_PREFIX: z.string().default('api/v1'),
    CORS_ORIGINS: z
      .string()
      .default(
        'http://localhost:3000,http://localhost:3001,http://127.0.0.1:3001,http://localhost:8081,http://localhost:19006',
      ),
    WEB_APP_URL: z.string().url().default('http://localhost:3001'),
    DATABASE_URL: z
      .string()
      .default('postgresql://postgres:postgres@localhost:5432/career_navigator'),
    REDIS_URL: z.string().default('redis://localhost:6379'),
    JWT_ACCESS_SECRET: z.string().optional(),
    JWT_REFRESH_SECRET: z.string().optional(),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
    JWT_REFRESH_TTL_DAYS: z.coerce.number().int().min(1).default(30),
    ADMIN_SESSION_TTL_MINUTES: z.coerce.number().int().min(5).default(30),
    LOGIN_MAX_FAILED_ATTEMPTS: z.coerce.number().int().min(3).default(5),
    LOGIN_LOCKOUT_MINUTES: z.coerce.number().int().min(1).default(15),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (!data.JWT_ACCESS_SECRET || data.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT_ACCESS_SECRET must be set and at least 32 characters in production',
        });
      }
      if (!data.JWT_REFRESH_SECRET || data.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET must be set and at least 32 characters in production',
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    JWT_ACCESS_SECRET: data.JWT_ACCESS_SECRET ?? DEV_DEFAULT_JWT_ACCESS_SECRET,
    JWT_REFRESH_SECRET: data.JWT_REFRESH_SECRET ?? DEV_DEFAULT_JWT_REFRESH_SECRET,
  }));

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const formatted = JSON.stringify(parsed.error.flatten().fieldErrors);
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}

export function getEnvConfig(): EnvConfig {
  return validateEnv(process.env as Record<string, unknown>);
}
