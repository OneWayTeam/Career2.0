import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
  getCookieValue,
  Public,
  RequestWithUser,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import { getEnvConfig } from '../../config/env.config';
import {
  ForgotPasswordDto,
  forgotPasswordSchema,
  LoginDto,
  loginSchema,
  LogoutDto,
  logoutSchema,
  OperatorLoginDto,
  operatorLoginSchema,
  RefreshTokenDto,
  refreshTokenSchema,
  RegisterDto,
  registerSchema,
  ResetPasswordDto,
  resetPasswordSchema,
  VerifyEmailDto,
  verifyEmailSchema,
} from './auth.dto';
import { AuthRequestContext, AuthService, type AuthTokensResponse } from './auth.service';

export const ACCESS_COOKIE_NAME = 'cn_access_token';
export const REFRESH_COOKIE_NAME = 'cn_refresh_token';

function extractContext(req: RequestWithUser): AuthRequestContext {
  const userAgentHeader = req.headers?.['user-agent'];
  const originHeader = req.headers?.origin;
  return {
    ipAddress: req.ip ?? req.socket?.remoteAddress,
    userAgent: Array.isArray(userAgentHeader) ? userAgentHeader[0] : userAgentHeader,
    origin: Array.isArray(originHeader) ? originHeader[0] : originHeader,
    correlationId: req.correlationId,
  };
}

function setAuthCookies(res: Response, tokens: AuthTokensResponse): void {
  const env = getEnvConfig();
  const isProd = env.NODE_ENV === 'production';
  const refreshTtlMs =
    tokens.user.role === 'PLATFORM_ADMIN'
      ? env.ADMIN_SESSION_TTL_MINUTES * 60 * 1000
      : env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000;

  res.cookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: env.JWT_ACCESS_TTL_SECONDS * 1000,
  });

  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: refreshTtlMs,
  });
}

function clearAuthCookies(res: Response): void {
  const isProd = getEnvConfig().NODE_ENV === 'production';
  const baseOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isProd,
    path: '/',
  };
  res.clearCookie(ACCESS_COOKIE_NAME, baseOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions);
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) dto: RegisterDto,
    @Req() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.register(dto, extractContext(req));
    setAuthCookies(res, tokens);
    return tokens;
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Req() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.login(dto, extractContext(req));
    setAuthCookies(res, tokens);
    return tokens;
  }

  @Public()
  @Post('operator/login')
  @HttpCode(HttpStatus.OK)
  async operatorLogin(
    @Body(new ZodValidationPipe(operatorLoginSchema)) dto: OperatorLoginDto,
    @Req() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tokens = await this.authService.operatorLogin(dto, extractContext(req));
    setAuthCookies(res, tokens);
    return tokens;
  }

  @Post('operator/extend-session')
  @UseGuards(RolesGuard)
  @Roles('PLATFORM_ADMIN')
  @HttpCode(HttpStatus.OK)
  async extendOperatorSession(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.extendOperatorSession(user, extractContext(req));
    const env = getEnvConfig();
    const isProd = env.NODE_ENV === 'production';
    res.cookie(ACCESS_COOKIE_NAME, result.accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      maxAge: env.JWT_ACCESS_TTL_SECONDS * 1000,
    });
    const existingRefreshCookie = getCookieValue(req.headers?.cookie, REFRESH_COOKIE_NAME);
    if (existingRefreshCookie) {
      res.cookie(REFRESH_COOKIE_NAME, existingRefreshCookie, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        path: '/',
        maxAge: env.ADMIN_SESSION_TTL_MINUTES * 60 * 1000,
      });
    }
    return result;
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body(new ZodValidationPipe(refreshTokenSchema)) dto: RefreshTokenDto,
    @Req() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken =
      dto.refreshToken ?? getCookieValue(req.headers?.cookie, REFRESH_COOKIE_NAME) ?? undefined;
    const tokens = await this.authService.refresh(
      { refreshToken },
      {
        ...extractContext(req),
        expectedUserId: req.headers['x-expected-user-id'],
      },
    );
    setAuthCookies(res, tokens);
    return tokens;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(logoutSchema)) dto: LogoutDto,
    @Req() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken =
      dto.refreshToken ?? getCookieValue(req.headers?.cookie, REFRESH_COOKIE_NAME) ?? undefined;
    const result = await this.authService.logout(user.id, user.sessionId, refreshToken);
    clearAuthCookies(res);
    return result;
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.logoutAll(user.id, extractContext(req));
    clearAuthCookies(res);
    return result;
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordDto,
    @Req() req: RequestWithUser,
  ) {
    return this.authService.forgotPassword(dto, extractContext(req));
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordDto,
    @Req() req: RequestWithUser,
  ) {
    return this.authService.resetPassword(dto, extractContext(req));
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body(new ZodValidationPipe(verifyEmailSchema)) dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }
}
