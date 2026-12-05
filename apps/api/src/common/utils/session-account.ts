import { UnauthorizedException } from '@nestjs/common';

export function assertSessionAccount(
  expected: string | string[] | undefined,
  authenticated: string,
) {
  if (expected !== undefined && expected !== authenticated) {
    throw new UnauthorizedException({
      code: 'SESSION_EXPIRED',
      message: 'The browser session belongs to a different account',
    });
  }
}
