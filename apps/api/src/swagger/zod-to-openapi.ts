import type {
  ParameterObject,
  SchemaObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import {
  ZodArray,
  ZodBoolean,
  ZodCatch,
  ZodDate,
  ZodDefault,
  ZodDiscriminatedUnion,
  ZodEffects,
  ZodEnum,
  ZodLiteral,
  ZodNativeEnum,
  ZodNullable,
  ZodNumber,
  ZodObject,
  ZodOptional,
  ZodPipeline,
  ZodReadonly,
  ZodRecord,
  ZodString,
  ZodTuple,
  ZodUnion,
  type ZodTypeAny,
} from 'zod';

interface UnwrappedSchema {
  inner: ZodTypeAny;
  isOptional: boolean;
  isNullable: boolean;
  hasDefault: boolean;
  defaultValue?: unknown;
  description?: string;
}

function unwrapZodSchema(schema: ZodTypeAny): UnwrappedSchema {
  let current: ZodTypeAny = schema;
  let isOptional = false;
  let isNullable = false;
  let hasDefault = false;
  let defaultValue: unknown;
  let description: string | undefined = current.description;

  let guard = 0;
  while (guard < 12) {
    guard += 1;
    if (!description && current.description) {
      description = current.description;
    }

    if (current instanceof ZodOptional) {
      isOptional = true;
      current = current._def.innerType as ZodTypeAny;
      continue;
    }

    if (current instanceof ZodNullable) {
      isNullable = true;
      current = current._def.innerType as ZodTypeAny;
      continue;
    }

    if (current instanceof ZodDefault) {
      isOptional = true;
      hasDefault = true;
      try {
        defaultValue = current._def.defaultValue();
      } catch {
        defaultValue = undefined;
      }
      current = current._def.innerType as ZodTypeAny;
      continue;
    }

    if (current instanceof ZodEffects) {
      current = current._def.schema as ZodTypeAny;
      continue;
    }

    if (current instanceof ZodCatch) {
      current = current._def.innerType as ZodTypeAny;
      continue;
    }

    if (current instanceof ZodReadonly) {
      current = current._def.innerType as ZodTypeAny;
      continue;
    }

    if (current instanceof ZodPipeline) {
      current = current._def.in as ZodTypeAny;
      continue;
    }

    break;
  }

  return {
    inner: current,
    isOptional,
    isNullable,
    hasDefault,
    defaultValue,
    description: description ?? current.description,
  };
}

export function zodToOpenApiSchema(schema: ZodTypeAny, depth = 0): SchemaObject {
  if (depth > 8) {
    return { type: 'object' };
  }

  const { inner, isNullable, hasDefault, defaultValue, description } = unwrapZodSchema(schema);
  const result = convertInnerSchema(inner, depth + 1);

  if (isNullable) {
    result.nullable = true;
  }
  if (hasDefault && defaultValue !== undefined) {
    result.default = defaultValue;
  }
  if (description && !result.description) {
    result.description = description;
  }

  return result;
}

function convertInnerSchema(inner: ZodTypeAny, depth: number): SchemaObject {
  if (inner instanceof ZodString) {
    const out: SchemaObject = { type: 'string' };
    for (const check of inner._def.checks) {
      switch (check.kind) {
        case 'min':
          out.minLength = check.value;
          break;
        case 'max':
          out.maxLength = check.value;
          break;
        case 'length':
          out.minLength = check.value;
          out.maxLength = check.value;
          break;
        case 'email':
          out.format = 'email';
          break;
        case 'uuid':
          out.format = 'uuid';
          break;
        case 'url':
          out.format = 'uri';
          break;
        case 'datetime':
          out.format = 'date-time';
          break;
        case 'regex':
          out.pattern = check.regex.source;
          break;
        default:
          break;
      }
    }
    return out;
  }

  if (inner instanceof ZodNumber) {
    const out: SchemaObject = { type: 'number' };
    for (const check of inner._def.checks) {
      switch (check.kind) {
        case 'int':
          out.type = 'integer';
          break;
        case 'min':
          out.minimum = check.value;
          break;
        case 'max':
          out.maximum = check.value;
          break;
        default:
          break;
      }
    }
    return out;
  }

  if (inner instanceof ZodBoolean) {
    return { type: 'boolean' };
  }

  if (inner instanceof ZodDate) {
    return { type: 'string', format: 'date-time' };
  }

  if (inner instanceof ZodEnum) {
    return {
      type: 'string',
      enum: [...(inner._def.values as string[])],
    };
  }

  if (inner instanceof ZodNativeEnum) {
    const values = Object.values(inner._def.values as Record<string, string | number>).filter(
      (value, index, arr) => arr.indexOf(value) === index,
    );
    const allNumbers = values.every((value) => typeof value === 'number');
    return {
      type: allNumbers ? 'number' : 'string',
      enum: values,
    };
  }

  if (inner instanceof ZodLiteral) {
    const val = inner._def.value;
    const typeName =
      typeof val === 'number' ? 'number' : typeof val === 'boolean' ? 'boolean' : 'string';
    return {
      type: typeName,
      enum: [val],
    };
  }

  if (inner instanceof ZodArray) {
    const out: SchemaObject = {
      type: 'array',
      items: zodToOpenApiSchema(inner._def.type as ZodTypeAny, depth),
    };
    if (inner._def.minLength) {
      out.minItems = inner._def.minLength.value;
    }
    if (inner._def.maxLength) {
      out.maxItems = inner._def.maxLength.value;
    }
    return out;
  }

  if (inner instanceof ZodObject) {
    const shape = inner._def.shape() as Record<string, ZodTypeAny>;
    const properties: Record<string, SchemaObject> = {};
    const required: string[] = [];

    for (const [key, fieldSchema] of Object.entries(shape)) {
      const unwrapped = unwrapZodSchema(fieldSchema);
      properties[key] = zodToOpenApiSchema(fieldSchema, depth);
      if (!unwrapped.isOptional) {
        required.push(key);
      }
    }

    const out: SchemaObject = {
      type: 'object',
      properties,
    };
    if (required.length > 0) {
      out.required = required;
    }
    return out;
  }

  if (inner instanceof ZodRecord) {
    return {
      type: 'object',
      additionalProperties: zodToOpenApiSchema(inner._def.valueType as ZodTypeAny, depth),
    };
  }

  if (inner instanceof ZodUnion) {
    const options = inner._def.options as ZodTypeAny[];
    return {
      oneOf: options.map((option) => zodToOpenApiSchema(option, depth)),
    };
  }

  if (inner instanceof ZodDiscriminatedUnion) {
    const options = Array.from(inner._def.options.values()) as ZodTypeAny[];
    return {
      oneOf: options.map((option) => zodToOpenApiSchema(option, depth)),
    };
  }

  if (inner instanceof ZodTuple) {
    const items = inner._def.items as ZodTypeAny[];
    return {
      type: 'array',
      items: items[0] ? zodToOpenApiSchema(items[0], depth) : { type: 'string' },
      minItems: items.length,
      maxItems: items.length,
    };
  }

  return { type: 'object' };
}

export function zodObjectToQueryParameters(schema: ZodTypeAny): ParameterObject[] {
  const { inner } = unwrapZodSchema(schema);
  if (!(inner instanceof ZodObject)) {
    return [];
  }

  const shape = inner._def.shape() as Record<string, ZodTypeAny>;
  const parameters: ParameterObject[] = [];

  for (const [name, fieldSchema] of Object.entries(shape)) {
    const unwrapped = unwrapZodSchema(fieldSchema);
    const openApiSchema = zodToOpenApiSchema(fieldSchema);
    parameters.push({
      name,
      in: 'query',
      required: !unwrapped.isOptional,
      description:
        unwrapped.description ?? openApiSchema.description ?? `Query-параметр \`${name}\``,
      schema: openApiSchema,
    });
  }

  return parameters;
}
