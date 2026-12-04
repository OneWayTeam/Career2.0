import { randomUUID } from 'node:crypto';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Response } from 'express';
import { Observable } from 'rxjs';
import type { RequestWithUser } from '../types/authenticated-user.interface';

const CORRELATION_HEADER = 'x-correlation-id';
const SAFE_CORRELATION_ID_REGEX = /^[A-Za-z0-9._-]{8,64}$/;

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpCtx = context.switchToHttp();
    const request = httpCtx.getRequest<RequestWithUser>();
    const response = httpCtx.getResponse<Response>();

    const headerValue = request.headers[CORRELATION_HEADER];
    const incomingId = Array.isArray(headerValue) ? headerValue[0] : headerValue;
    const correlationId =
      incomingId && SAFE_CORRELATION_ID_REGEX.test(incomingId) ? incomingId : randomUUID();

    request.correlationId = correlationId;
    response.setHeader('X-Correlation-Id', correlationId);

    return next.handle();
  }
}
