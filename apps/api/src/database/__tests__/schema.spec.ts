import { readFileSync } from 'fs';
import { join } from 'path';
import { Prisma, UserRole, OrgSubRole, AssignmentEvaluationMode } from '@prisma/client';
import {
  buildDiagnosticQuestionBank,
  deterministicUuid,
  hashPasswordScrypt,
  SEED_GUAP_SPECIALTIES,
  SEED_SKILLS,
} from '../../../prisma/seed-data';

describe('Database Schema & Seed Integrity', () => {
  const schemaPath = join(__dirname, '..', '..', '..', 'prisma', 'schema.prisma');
  const migrationPath = join(
    __dirname,
    '..',
    '..',
    '..',
    'prisma',
    'migrations',
    '20261204000000_init',
    'migration.sql',
  );
  const schemaContent = readFileSync(schemaPath, 'utf-8');
  const migrationContent = readFileSync(migrationPath, 'utf-8');

  it('defines all 65 normalized Prisma models and 40 PostgreSQL enums', () => {
    const modelMatches = schemaContent.match(/^model\s+\w+\s+\{/gm) ?? [];
    const enumMatches = schemaContent.match(/^enum\s+\w+\s+\{/gm) ?? [];

    expect(modelMatches).toHaveLength(65);
    expect(enumMatches).toHaveLength(40);
    expect(Prisma.dmmf.datamodel.models).toHaveLength(65);
    expect(Prisma.dmmf.datamodel.enums).toHaveLength(40);
  });

  it('uses UUID primary keys across all 65 models', () => {
    for (const model of Prisma.dmmf.datamodel.models) {
      const idFields = model.fields.filter((f) => f.isId);
      expect(idFields.length).toBe(1);
      expect(idFields[0]?.type).toBe('String');
    }
  });

  it('exposes canonical UserRole, OrgSubRole, and AssignmentEvaluationMode enums', () => {
    expect(Object.values(UserRole).sort()).toEqual([
      'ORG_MEMBER',
      'PARENT',
      'PLATFORM_ADMIN',
      'STUDENT',
    ]);
    expect(Object.values(OrgSubRole).sort()).toEqual([
      'ADMISSIONS_CAREER',
      'CURATOR',
      'METHODIST',
      'ORG_ADMIN',
      'TEACHER_REVIEWER',
    ]);
    expect(Object.values(AssignmentEvaluationMode).sort()).toEqual(['AI_RUBRIC', 'AUTO', 'MANUAL']);
  });

  it('includes PostgreSQL extensions and partial unique indexes in initial migration', () => {
    expect(migrationContent).toContain('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
    expect(migrationContent).toContain(
      'CREATE UNIQUE INDEX IF NOT EXISTS "users_lower_email_active_uq"',
    );
    expect(migrationContent).toContain(
      'CREATE UNIQUE INDEX IF NOT EXISTS "enrollment_requests_pending_uq"',
    );
    expect(migrationContent).toContain(
      'CREATE UNIQUE INDEX IF NOT EXISTS "assignment_submissions_idempotency_uq"',
    );
  });

  it('builds 104 diagnostic questions across CORE, CROSS, SPECIALTY_DEEP, and SOFT_SKILL with valid skill weights', () => {
    const questions = buildDiagnosticQuestionBank();
    expect(questions).toHaveLength(104);

    const byCategory = questions.reduce<Record<string, number>>((acc, q) => {
      acc[q.category] = (acc[q.category] ?? 0) + 1;
      return acc;
    }, {});

    expect(byCategory).toEqual({
      CORE: 32,
      CROSS: 24,
      SPECIALTY_DEEP: 28,
      SOFT_SKILL: 20,
    });

    const validSkillCodes = new Set(SEED_SKILLS.map((s) => s.code));
    for (const q of questions) {
      expect(validSkillCodes.has(q.primarySkillCode)).toBe(true);
      expect(q.options.length).toBeGreaterThanOrEqual(4);
      for (const opt of q.options) {
        expect(opt.weights.length).toBeGreaterThanOrEqual(1);
        for (const w of opt.weights) {
          expect(validSkillCodes.has(w.skillCode)).toBe(true);
          expect(w.weight).toBeGreaterThan(0);
        }
      }
    }
  });

  it('seeds 6 GUAP specialties with 9th & 11th grade Budget & Paid passing scores across 2023-2026', () => {
    expect(SEED_GUAP_SPECIALTIES).toHaveLength(6);

    const hasGrade9 = SEED_GUAP_SPECIALTIES.some((s) =>
      s.passingScores.some((ps) => ps.baseGrade === 'GRADE_9'),
    );
    const hasGrade11 = SEED_GUAP_SPECIALTIES.some((s) =>
      s.passingScores.some((ps) => ps.baseGrade === 'GRADE_11'),
    );
    const hasBudget = SEED_GUAP_SPECIALTIES.some((s) =>
      s.passingScores.some((ps) => ps.fundingType === 'BUDGET'),
    );
    const hasPaid = SEED_GUAP_SPECIALTIES.some((s) =>
      s.passingScores.some((ps) => ps.fundingType === 'PAID'),
    );

    expect(hasGrade9).toBe(true);
    expect(hasGrade11).toBe(true);
    expect(hasBudget).toBe(true);
    expect(hasPaid).toBe(true);

    for (const spec of SEED_GUAP_SPECIALTIES) {
      const years = new Set(spec.passingScores.map((ps) => ps.year));
      expect(years.has(2023)).toBe(true);
      expect(years.has(2024)).toBe(true);
      expect(years.has(2025)).toBe(true);
      expect(years.has(2026)).toBe(true);
    }
  });

  it('generates deterministic UUIDs and scrypt password hashes without plaintext', () => {
    const id1 = deterministicUuid('user:student');
    const id2 = deterministicUuid('user:student');
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);

    const hash = hashPasswordScrypt('DemoPass123!', 'student@guap-demo.ru');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(hash).not.toContain('DemoPass123!');
  });
});
