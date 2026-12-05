import { ApiError } from '@career-nav/api-contracts';
import { lightTheme } from '@career-nav/design-tokens';
import { getVisibleWebNav } from '@career-nav/domain';
import type { UserRole } from '@career-nav/shared-types';
import { loginSchema } from '@career-nav/shared-validation';
import { Compass } from 'lucide-react';
import { env } from '@/config/env';

const DEFAULT_ROLE: UserRole = 'STUDENT';

export function App() {
  const { colors, radii, spacing } = lightTheme;
  const studentNav = getVisibleWebNav(DEFAULT_ROLE);
  const sampleValidation = loginSchema.safeParse({
    email: 'student@guap.ru',
    password: 'Password123',
  });
  const sampleErrorClass = ApiError.name;

  return (
    <main
      style={{
        minHeight: '100vh',
        backgroundColor: colors.background,
        color: colors.textPrimary,
        fontFamily: 'Inter, system-ui, sans-serif',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing[24],
      }}
    >
      <section
        style={{
          width: '100%',
          maxWidth: 560,
          backgroundColor: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: radii.lg,
          padding: spacing[24],
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: spacing[12],
            marginBottom: spacing[16],
          }}
        >
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: radii.md,
              backgroundColor: colors.primarySubtle,
              color: colors.primary,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Compass size={22} strokeWidth={1.75} />
          </span>
          <div>
            <h1
              style={{
                margin: 0,
                fontFamily: 'Manrope, system-ui, sans-serif',
                fontSize: 22,
                lineHeight: '28px',
                fontWeight: 600,
              }}
            >
              {env.appName}
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: 14,
                lineHeight: '20px',
                color: colors.textSecondary,
              }}
            >
              Веб-платформа · @career-nav/web
            </p>
          </div>
        </div>

        <dl
          style={{
            margin: 0,
            display: 'grid',
            gap: spacing[8],
            fontSize: 14,
            lineHeight: '20px',
            color: colors.textSecondary,
          }}
        >
          <div>
            <dt style={{ fontWeight: 500, color: colors.textPrimary, display: 'inline' }}>
              API URL:{' '}
            </dt>
            <dd style={{ margin: 0, display: 'inline' }}>{env.apiUrl}</dd>
          </div>
          <div>
            <dt style={{ fontWeight: 500, color: colors.textPrimary, display: 'inline' }}>
              Режим данных:{' '}
            </dt>
            <dd style={{ margin: 0, display: 'inline' }}>{env.dataSource}</dd>
          </div>
          <div>
            <dt style={{ fontWeight: 500, color: colors.textPrimary, display: 'inline' }}>
              Готовность пакетов:{' '}
            </dt>
            <dd style={{ margin: 0, display: 'inline' }}>
              {studentNav.length} разделов · валидация {sampleValidation.success ? 'OK' : 'ERR'} ·{' '}
              {sampleErrorClass}
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
