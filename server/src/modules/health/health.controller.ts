import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { Response } from 'express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { HealthReport, HealthService } from './health.service';

@ApiTags('底座 · 健康检查')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: '健康检查（数据库/缓存依赖，依赖不可用返回 503）' })
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthReport> {
    const report = await this.healthService.check();
    if (report.status !== 'ok') {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return report;
  }

  /**
   * 存活探针：只证明 HTTP 端口在监听，不查数据库/缓存。
   * 微信云托管的「健康检查」建议填这里（探活），依赖状态用 /api/health 单独观测；
   * 否则数据库短暂抖动会让平台反复重启容器，放大故障。
   */
  @Public()
  @Get('live')
  @ApiOperation({ summary: '存活检查（不依赖数据库/缓存）' })
  live(): { status: 'ok'; uptimeSeconds: number } {
    return { status: 'ok', uptimeSeconds: Math.floor(process.uptime()) };
  }
}
