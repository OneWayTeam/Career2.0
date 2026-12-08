import { Test } from '@nestjs/testing';
import type { ParameterObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
import { AppModule } from '../../app.module';
import { PrismaService } from '../../database/prisma.service';
import { configureApp } from '../../main';
import { zodObjectToQueryParameters, zodToOpenApiSchema } from '../zod-to-openapi';

describe('Swagger / OpenAPI documentation', () => {
  describe('zodToOpenApiSchema', () => {
    it('converts objects, enums, numbers, strings, arrays, defaults, and nullable/optional fields', () => {
      const sampleSchema = z.object({
        email: z.string().email().max(120),
        age: z.number().int().min(14).max(99).optional(),
        role: z.enum(['STUDENT', 'PARENT']).default('STUDENT'),
        tags: z.array(z.string().min(1)).min(1).max(5).nullable(),
      });

      const openApi = zodToOpenApiSchema(sampleSchema);
      expect(openApi.type).toBe('object');
      expect(openApi.required).toEqual(['email', 'tags']);
      expect(openApi.properties?.email).toEqual({
        type: 'string',
        format: 'email',
        maxLength: 120,
      });
      expect(openApi.properties?.age).toEqual({
        type: 'integer',
        minimum: 14,
        maximum: 99,
      });
      expect(openApi.properties?.role).toEqual({
        type: 'string',
        enum: ['STUDENT', 'PARENT'],
        default: 'STUDENT',
      });
      expect(openApi.properties?.tags).toEqual({
        type: 'array',
        items: { type: 'string', minLength: 1 },
        minItems: 1,
        maxItems: 5,
        nullable: true,
      });

      const queryParams = zodObjectToQueryParameters(sampleSchema);
      expect(queryParams.map((p) => p.name)).toEqual(['email', 'age', 'role', 'tags']);
      expect(queryParams.find((p) => p.name === 'email')?.required).toBe(true);
      expect(queryParams.find((p) => p.name === 'age')?.required).toBe(false);
    });
  });

  describe('createSwaggerDocument(app)', () => {
    it('generates clean grouped OpenAPI spec with summaries, Zod schemas, RBAC security, and without duplicate aliases', async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(PrismaService)
        .useValue({
          $connect: jest.fn(),
          $disconnect: jest.fn(),
          $queryRaw: jest.fn(),
        })
        .compile();

      const app = moduleRef.createNestApplication();
      const { swaggerDocument } = configureApp(app);

      try {
        const paths = Object.entries(swaggerDocument.paths ?? {});
        expect((swaggerDocument.tags ?? []).length).toBe(10);
        expect(Object.keys(swaggerDocument.components?.schemas ?? {})).toEqual([
          'ApiSuccessEnvelope',
          'ApiErrorEnvelope',
        ]);

        let totalOps = 0;
        let opsWithBody = 0;
        let opsWithQuery = 0;
        const missingSummary: string[] = [];

        for (const [pathKey, pathItem] of paths) {
          for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
            const op = pathItem[method];
            if (!op) continue;
            totalOps += 1;
            if (!op.summary || op.summary.trim().length === 0) {
              missingSummary.push(`${method.toUpperCase()} ${pathKey}`);
            }
            if (op.requestBody) opsWithBody += 1;
            if ((op.parameters ?? []).some((p) => !('$ref' in p) && p.in === 'query')) {
              opsWithQuery += 1;
            }
          }
        }

        expect(totalOps).toBeGreaterThanOrEqual(165);
        expect(missingSummary).toEqual([]);
        expect(opsWithBody).toBeGreaterThanOrEqual(55);
        expect(opsWithQuery).toBeGreaterThanOrEqual(15);

        // Duplicate Roadmap array aliases are hidden from Swagger UI
        expect(swaggerDocument.paths['/api/v1/roadmap/nodes/{id}']).toBeDefined();
        expect(swaggerDocument.paths['/api/v1/student/roadmap/steps/{id}']).toBeUndefined();

        // Public login endpoint: no bearer required, Zod requestBody + example
        const loginOp = swaggerDocument.paths['/api/v1/auth/login']?.post;
        expect(loginOp?.security).toEqual([]);
        expect(loginOp?.summary).toContain('Вход');
        const loginBody = loginOp?.requestBody;
        expect(loginBody && !('$ref' in loginBody)).toBe(true);
        if (loginBody && !('$ref' in loginBody)) {
          const schema = loginBody.content['application/json']?.schema;
          expect(schema && !('$ref' in schema) && schema.properties?.email).toBeDefined();
          expect(loginBody.content['application/json']?.example).toEqual({
            email: 'student@guap-demo.ru',
            password: 'DemoPass123!',
          });
        }

        // Protected admin endpoint: bearer security + RBAC note + query params + 401/403 (no 429 spam)
        const auditOp = swaggerDocument.paths['/api/v1/admin/audit-logs']?.get;
        expect(auditOp?.security).toEqual([{ bearer: [] }]);
        expect(auditOp?.description).toContain('PLATFORM_ADMIN');
        expect(auditOp?.responses?.['401']).toBeDefined();
        expect(auditOp?.responses?.['403']).toBeDefined();
        expect(auditOp?.responses?.['429']).toBeUndefined();
        const auditParams = (auditOp?.parameters ?? []).filter(
          (p): p is ParameterObject => !('$ref' in p),
        );
        expect(auditParams.some((p) => p.in === 'query' && p.name === 'page')).toBe(true);

        // Zero forbidden legal code references in Swagger descriptions
        const serialized = JSON.stringify(swaggerDocument);
        expect(serialized).not.toMatch(/152-?\s*фз|фз-?\s*152/i);
      } finally {
        await app.close();
      }
    });
  });
});
