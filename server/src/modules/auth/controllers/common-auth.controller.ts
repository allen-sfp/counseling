import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { AuthPrincipal } from '../../../common/types/auth-principal';
import { getRequestMeta } from '../../../common/utils/request-meta.util';
import { AuthService } from '../auth.service';
import { MeDto, RefreshResultDto } from '../dto/auth-response.dto';
import { LogoutDto, RefreshTokenDto } from '../dto/auth.dto';

/**
 * 底座认证接口：C/Z/O 三端共用（刷新、登出、当前账号）。
 */
@ApiTags('底座 · 认证')
@ApiBearerAuth()
@Controller('g/auth')
export class CommonAuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '刷新令牌（轮换，旧 refresh 失效）' })
  refresh(@Body() dto: RefreshTokenDto): Promise<RefreshResultDto> {
    return this.authService.refresh(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '退出登录（access 进黑名单 + refresh 吊销）' })
  async logout(
    @CurrentUser() principal: AuthPrincipal,
    @Body() dto: LogoutDto,
    @Req() req: Request & { traceId?: string },
  ): Promise<{ success: boolean }> {
    await this.authService.logout(principal, dto, getRequestMeta(req));
    return { success: true };
  }

  @Get('me')
  @ApiOperation({ summary: '当前账号信息与权限点（A4-03）' })
  me(@CurrentUser() principal: AuthPrincipal): Promise<MeDto> {
    return this.authService.me(principal);
  }
}
