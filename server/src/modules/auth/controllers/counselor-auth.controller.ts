import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import { AuthService } from '../auth.service';
import { AuthSessionDto, SmsCodeResultDto } from '../dto/auth-response.dto';
import { BackendLoginDto, SendSmsCodeDto } from '../dto/auth.dto';
import { getRequestMeta } from '../../../common/utils/request-meta.util';
import { Req } from '@nestjs/common';
import { Request } from 'express';

@ApiTags('咨询师端 · 认证')
@Controller('z/auth')
export class CounselorAuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('sms-code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '发送登录验证码（Z6）' })
  sendCode(@Body() dto: SendSmsCodeDto): Promise<SmsCodeResultDto> {
    return this.authService.sendSms('login', dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '咨询师后台登录（Z6/A1-07）' })
  login(
    @Body() dto: BackendLoginDto,
    @Req() req: Request & { traceId?: string },
  ): Promise<AuthSessionDto> {
    return this.authService.backendLogin('counselor', dto, getRequestMeta(req));
  }
}
