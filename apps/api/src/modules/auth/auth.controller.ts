import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
  RequestWithUser,
  ZodValidationPipe,
} from '../../common';
import {
  ForgotPasswordDto,
  forgotPasswordSchema,
  LoginDto,
  loginSchema,
  LogoutDto,
  logoutSchema,
  RefreshTokenDto,
  refreshTokenSchema,
  RegisterDto,
  registerSchema,
  ResetPasswordDto,
  resetPasswordSchema,
  VerifyEmailDto,
  verifyEmailSchema,
} from './auth.dto';
import { AuthRequestContext, AuthService } from './auth.service';

function extractContext(req: RequestWithUser): AuthRequestContext {
  const userAgentHeader = req.headers?.['user-agent'];
  return {
    ipAddress: req.ip ?? req.socket?.remoteAddress,
    userAgent: Array.isArray(userAgentHeader) ? userAgentHeader[0] : userAgentHeader,
    correlationId: req.correlationId,
  };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) dto: RegisterDto,
    @Req() req: RequestWithUser,
  ) {
    return this.authService.register(dto, extractContext(req));
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Req() req: RequestWithUser,
  ) {
    return this.authService.login(dto, extractContext(req));
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body(new ZodValidationPipe(refreshTokenSchema)) dto: RefreshTokenDto,
    @Req() req: RequestWithUser,
  ) {
    return this.authService.refresh(dto, extractContext(req));
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(logoutSchema)) dto: LogoutDto,
  ) {
    return this.authService.logout(user.id, user.sessionId, dto.refreshToken);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  async logoutAll(@CurrentUser() user: AuthenticatedUser, @Req() req: RequestWithUser) {
    return this.authService.logoutAll(user.id, extractContext(req));
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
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
