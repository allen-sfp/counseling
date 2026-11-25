import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { DashboardOverviewQueryDto } from './dashboard.dto';
import { DashboardService } from './dashboard.service';

@ApiTags('运营系统 · 数据看板（O4）')
@ApiBearerAuth()
@Controller('o/dashboard')
export class DashboardAdminController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  @RequirePermissions('menu:dashboard')
  @ApiOperation({ summary: '运营看板：漏斗/ROI/供给/趋势聚合' })
  overview(@Query() query: DashboardOverviewQueryDto) {
    return this.dashboard.overview(query);
  }
}

@ApiTags('咨询师端 · 工作台（Z1）')
@ApiBearerAuth()
@Controller('z/workbench')
export class CounselorWorkbenchController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  @ApiOperation({ summary: '工作台聚合：今日预约/待解读测评/未读消息/风险提示' })
  overview(@CurrentUser() principal: AuthPrincipal) {
    return this.dashboard.workbench(principal);
  }
}
