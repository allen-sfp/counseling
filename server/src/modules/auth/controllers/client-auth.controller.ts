import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { getRequestMeta } from '../../../common/utils/request-meta.util';
import { AuthSessionDto, SmsCodeResultDto, UserView } from '../dto/auth-response.dto';
import { BindPhoneDto, SendSmsCodeDto, WxLoginDto } from '../dto/auth.dto';
import { AuthService } from '../auth.service';

@ApiTags('C端 · 认证')
@Controller('c/auth')
export class ClientAuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('wx-login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '微信授权登录（C9/G-26/G-27）' })
  wxLogin(@Body() dto: WxLoginDto, @Req() req: Request & { traceId?: string }): Promise<AuthSessionDto> {
    return this.authService.clientLogin(dto, getRequestMeta(req));
  }

  @Public()
  @Post('bind-phone/code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '发送绑定手机号验证码（G-27）' })
  sendBindCode(@Body() dto: SendSmsCodeDto): Promise<SmsCodeResultDto> {
    return this.authService.sendSms('bind', dto);
  }

  @Post('bind-phone')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '绑定手机号（G-27/G-30）' })
  bindPhone(
    @CurrentUser('sub') userId: string,
    @Body() dto: BindPhoneDto,
    @Req() req: Request & { traceId?: string },
  ): Promise<UserView> {
    return this.authService.bindPhone(userId, dto, getRequestMeta(req));
  }
}
