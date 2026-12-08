import type { INestApplication, Type } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { ModulesContainer, Reflector } from '@nestjs/core';
import {
  DocumentBuilder,
  type OpenAPIObject,
  type SwaggerCustomOptions,
  SwaggerModule,
} from '@nestjs/swagger';
import type {
  OperationObject,
  ParameterObject,
  PathItemObject,
  ReferenceObject,
  ResponseObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import type { OrgSubRole, UserRole } from '@prisma/client';
import { IS_PUBLIC_KEY, ORG_SUB_ROLES_KEY, ROLES_KEY, ZodValidationPipe } from '../common';
import {
  SWAGGER_COMMON_SCHEMAS,
  SWAGGER_EXAMPLES,
  SWAGGER_OVERVIEW_DESCRIPTION,
  SWAGGER_PATH_PARAMS,
  SWAGGER_SSE_OPERATIONS,
  SWAGGER_SUMMARIES,
  SWAGGER_TAG_MAP,
  SWAGGER_TAGS,
} from './swagger-catalog';
import { zodObjectToQueryParameters, zodToOpenApiSchema } from './zod-to-openapi';

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
type HttpMethodKey = (typeof HTTP_METHODS)[number];

interface HandlerMeta {
  isPublic: boolean;
  roles: UserRole[];
  orgSubRoles: OrgSubRole[];
  bodyPipe?: ZodValidationPipe;
  queryPipe?: ZodValidationPipe;
}

interface RawRouteArg {
  pipes?: unknown[];
}

export const SWAGGER_UI_OPTIONS: SwaggerCustomOptions = {
  jsonDocumentUrl: 'api/docs-json',
  customSiteTitle: 'Career Navigator 2.0 — API Docs',
  swaggerOptions: {
    persistAuthorization: true,
    docExpansion: 'none',
    filter: true,
    displayRequestDuration: true,
    defaultModelsExpandDepth: 0,
  },
};

function isParam(param: ParameterObject | ReferenceObject): param is ParameterObject {
  return !('$ref' in param);
}

function parseOperationId(operationId: string): { baseId: string; isDuplicateAlias: boolean } {
  const match = /^(.+)\[(\d+)\]$/.exec(operationId);
  if (!match) return { baseId: operationId, isDuplicateAlias: false };
  return { baseId: match[1]!, isDuplicateAlias: Number(match[2]) > 0 };
}

function collectHandlers(app: INestApplication): Map<string, HandlerMeta> {
  const map = new Map<string, HandlerMeta>();
  const reflector = app.get(Reflector, { strict: false });
  const modules = app.get(ModulesContainer, { strict: false });
  if (!modules) return map;

  for (const mod of modules.values()) {
    for (const wrapper of mod.controllers.values()) {
      const ctrl = wrapper.metatype as Type<unknown> | undefined;
      if (!ctrl?.prototype) continue;

      const proto = ctrl.prototype as Record<string, unknown>;
      for (const methodName of Object.getOwnPropertyNames(proto)) {
        if (methodName === 'constructor' || typeof proto[methodName] !== 'function') continue;

        const targets = [proto[methodName] as (...args: unknown[]) => unknown, ctrl];
        const routeArgs =
          (Reflect.getMetadata(ROUTE_ARGS_METADATA, ctrl, methodName) as
            Record<string, RawRouteArg> | undefined) ?? {};

        let bodyPipe: ZodValidationPipe | undefined;
        let queryPipe: ZodValidationPipe | undefined;

        for (const [key, meta] of Object.entries(routeArgs)) {
          const type = Number.parseInt(key.split(':')[0] ?? '-1', 10);
          const pipe = (meta.pipes ?? []).find(
            (p): p is ZodValidationPipe => p instanceof ZodValidationPipe,
          );
          if (!pipe) continue;
          if (type === RouteParamtypes.BODY && !bodyPipe) bodyPipe = pipe;
          if (type === RouteParamtypes.QUERY && !queryPipe) queryPipe = pipe;
        }

        map.set(`${ctrl.name}_${methodName}`, {
          isPublic: Boolean(reflector?.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)),
          roles: reflector?.getAllAndOverride<UserRole[]>(ROLES_KEY, targets) ?? [],
          orgSubRoles: reflector?.getAllAndOverride<OrgSubRole[]>(ORG_SUB_ROLES_KEY, targets) ?? [],
          bodyPipe,
          queryPipe,
        });
      }
    }
  }

  return map;
}

function formatAccessNote(meta?: HandlerMeta): string | undefined {
  if (!meta) return undefined;
  if (meta.isPublic) return 'Публичный эндпоинт.';
  if (meta.roles.length === 0 && meta.orgSubRoles.length === 0) return 'Требуется авторизация.';
  const parts: string[] = [];
  if (meta.roles.length > 0) parts.push(`роли: \`${meta.roles.join(', ')}\``);
  if (meta.orgSubRoles.length > 0) parts.push(`подроли: \`${meta.orgSubRoles.join(', ')}\``);
  return `Доступ: ${parts.join(' · ')}.`;
}

function addError(
  responses: Record<string, ResponseObject | ReferenceObject>,
  code: string,
  description: string,
): void {
  if (responses[code]) return;
  responses[code] = {
    description,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiErrorEnvelope' } } },
  };
}

function enrichOperation(
  pathKey: string,
  method: HttpMethodKey,
  op: OperationObject,
  baseId: string,
  meta?: HandlerMeta,
): void {
  // 1. Remap tags into 10 clean groups
  if (op.tags?.length) {
    op.tags = Array.from(new Set(op.tags.map((t) => SWAGGER_TAG_MAP[t] ?? t)));
  }

  // 2. Concise summary + short RBAC note
  op.summary = SWAGGER_SUMMARIES[baseId] ?? op.summary ?? `${method.toUpperCase()} ${pathKey}`;
  const accessNote = formatAccessNote(meta);
  if (accessNote && !op.description) {
    op.description = accessNote;
  }

  // 3. Auth security
  op.security = meta?.isPublic ? [] : [{ bearer: [] }];

  // 4. Path & Zod Query parameters
  const params = (op.parameters ?? []).slice();
  const seen = new Set<string>();
  for (const param of params) {
    if (!isParam(param)) continue;
    seen.add(`${param.in}:${param.name}`);
    if (param.in === 'path') {
      const hint = SWAGGER_PATH_PARAMS[param.name];
      if (hint) {
        param.description = param.description ?? hint.description;
        if (param.example === undefined) param.example = hint.example;
      }
    }
  }

  if (meta?.queryPipe) {
    for (const qp of zodObjectToQueryParameters(meta.queryPipe.schema)) {
      if (!seen.has(`query:${qp.name}`)) {
        params.push(qp);
        seen.add(`query:${qp.name}`);
      }
    }
  }
  op.parameters = params;

  // 5. Zod Request Body
  if (meta?.bodyPipe && (method === 'post' || method === 'patch' || method === 'put')) {
    const example = SWAGGER_EXAMPLES[baseId];
    op.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: zodToOpenApiSchema(meta.bodyPipe.schema),
          ...(example ? { example } : {}),
        },
      },
    };
  }

  // 6. Clean responses (2xx + relevant 400/401/403 only)
  const responses = (op.responses ?? {}) as Record<string, ResponseObject | ReferenceObject>;
  for (const [status, raw] of Object.entries(responses)) {
    if (!status.startsWith('2') || '$ref' in raw) continue;
    raw.description = raw.description || (status === '201' ? 'Создано' : 'Успешно');
    if (!raw.content && status !== '204') {
      raw.content = SWAGGER_SSE_OPERATIONS.has(baseId)
        ? { 'text/event-stream': { schema: { type: 'string' } } }
        : { 'application/json': { schema: { $ref: '#/components/schemas/ApiSuccessEnvelope' } } };
    }
  }

  if (meta?.bodyPipe || meta?.queryPipe) addError(responses, '400', 'Ошибка валидации');
  if (!meta?.isPublic) {
    addError(responses, '401', 'Требуется авторизация');
    if ((meta?.roles.length ?? 0) > 0 || (meta?.orgSubRoles.length ?? 0) > 0) {
      addError(responses, '403', 'Недостаточно прав');
    }
  }
  op.responses = responses;
}

export function createSwaggerDocument(app: INestApplication): OpenAPIObject {
  const builder = new DocumentBuilder()
    .setTitle('Career Navigator 2.0 API')
    .setDescription(SWAGGER_OVERVIEW_DESCRIPTION)
    .setVersion('1.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' }, 'bearer');

  for (const tag of SWAGGER_TAGS) {
    builder.addTag(tag.name, tag.description);
  }

  const document = SwaggerModule.createDocument(app, builder.build());
  document.components = {
    ...(document.components ?? {}),
    schemas: { ...(document.components?.schemas ?? {}), ...SWAGGER_COMMON_SCHEMAS },
  };

  const handlers = collectHandlers(app);

  for (const [pathKey, rawItem] of Object.entries(document.paths ?? {})) {
    const item = rawItem as PathItemObject;
    let remainingOps = 0;

    for (const method of HTTP_METHODS) {
      const op = item[method];
      if (!op) continue;

      const { baseId, isDuplicateAlias } = parseOperationId(
        op.operationId ?? `${method}_${pathKey}`,
      );
      if (isDuplicateAlias) {
        delete item[method];
        continue;
      }

      enrichOperation(pathKey, method, op, baseId, handlers.get(baseId));
      remainingOps += 1;
    }

    if (remainingOps === 0) {
      delete document.paths[pathKey];
    }
  }

  return document;
}
