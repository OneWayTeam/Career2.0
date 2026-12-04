import { randomUUID } from 'node:crypto';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import type { RequestWithUser } from '../types/authenticated-user.interface';

export interface ApiSuccessEnvelope<T = unknown> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
  correlationId: string;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

@Injectable()
export class TransformResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();

    return next.handle().pipe(
      map((payload: unknown) => {
        const correlationId = request.correlationId ?? randomUUID();

        if (isObjectRecord(payload) && typeof payload.success === 'boolean') {
          return {
            ...payload,
            correlationId:
              typeof payload.correlationId === 'string' ? payload.correlationId : correlationId,
          };
        }

        if (
          isObjectRecord(payload) &&
          'data' in payload &&
          'meta' in payload &&
          Object.keys(payload).length === 2 &&
          isObjectRecord(payload.meta)
        ) {
          const envelope: ApiSuccessEnvelope = {
            success: true,
            data: payload.data,
            meta: payload.meta,
            correlationId,
          };
          return envelope;
        }

        const envelope: ApiSuccessEnvelope = {
          success: true,
          data: payload,
          correlationId,
        };
        return envelope;
      }),
    );
  }
}
