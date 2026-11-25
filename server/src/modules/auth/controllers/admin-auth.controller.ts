import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '../../../common/decorators/public.decorator';
import { getRequestMeta } from '../../../common/utils/request-meta.util';
import { AuthService } from '../auth.service';
import { AuthSessionDto, SmsCodeResultDto } from '../dto/auth-response.dto';
import { BackendLoginDto, SendSmsCodeDto } from '../dto/auth.dto';

@ApiTags('运营系统 · 认证')
@Controller('o/auth')
export class AdminAuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('sms-code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '发送登录验证码（A1）' })
  sendCode(@Body() dto: SendSmsCodeDto): Promise<SmsCodeResultDto> {
    return this.authService.sendSms('login', dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '运营后台登录（A1-07 失败锁定）' })
  login(
    @Body() dto: BackendLoginDto,
    @Req() req: Request & { traceId?: string },
  ): Promise<AuthSessionDto> {
    return this.authService.backendLogin('admin', dto, getRequestMeta(req));
  }
}
