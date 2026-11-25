import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  CreateOfferingDto,
  ListCounselorsQueryDto,
  ListOfferingsQueryDto,
  RenewCounselorDto,
  ReviewCounselorDto,
  ReviewOfferingDto,
  SuspendCounselorDto,
  UpdateOfferingDto,
  UpsertCounselorDto,
} from './counselor.dto';
import { CounselorService } from './counselor.service';

@ApiTags('咨询师端 · 资质入驻（Z6）')
@ApiBearerAuth()
@Controller('z/counselor')
export class CounselorSelfController {
  constructor(private readonly counselorService: CounselorService) {}

  @Get('profile')
  @ApiOperation({ summary: '我的资质档案（含审核状态与意见）' })
  profile(@CurrentUser() principal: AuthPrincipal) {
    return this.counselorService.myProfile(principal);
  }

  @Put('profile')
  @ApiOperation({ summary: '保存入驻资料（草稿/驳回状态可改）' })
  save(
    @Body() dto: UpsertCounselorDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.upsertProfile(dto, principal, meta);
  }

  @Post('submit')
  @ApiOperation({ summary: '提交入驻审核' })
  submit(@CurrentUser() principal: AuthPrincipal, @RequestMetaParam() meta: RequestMeta) {
    return this.counselorService.submit(principal, meta);
  }

  @Post('renew')
  @ApiOperation({ summary: '提交资质续期' })
  renew(
    @Body() dto: RenewCounselorDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.renew(dto, principal, meta);
  }
}

@ApiTags('咨询师端 · 服务上架（Z7）')
@ApiBearerAuth()
@Controller('z/services')
export class OfferingSelfController {
  constructor(private readonly counselorService: CounselorService) {}

  @Get()
  @ApiOperation({ summary: '我的服务列表' })
  list(@CurrentUser() principal: AuthPrincipal) {
    return this.counselorService.myOfferings(principal);
  }

  @Post()
  @ApiOperation({ summary: '创建服务（草稿）' })
  create(
    @Body() dto: CreateOfferingDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.createOffering(dto, principal, meta);
  }

  @Put(':offeringId')
  @ApiOperation({ summary: '更新服务' })
  update(
    @Param('offeringId') offeringId: string,
    @Body() dto: UpdateOfferingDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.updateOffering(offeringId, dto, principal, meta);
  }

  @Post(':offeringId/submit')
  @ApiOperation({ summary: '提交上架审核' })
  submit(
    @Param('offeringId') offeringId: string,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.submitOffering(offeringId, principal, meta);
  }

  @Post(':offeringId/offline')
  @ApiOperation({ summary: '下架服务' })
  offline(
    @Param('offeringId') offeringId: string,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.offlineOffering(offeringId, principal, meta);
  }
}

@ApiTags('运营系统 · 咨询师审核（O1）')
@Controller('o/counselors')
export class CounselorAdminController {
  constructor(private readonly counselorService: CounselorService) {}

  @Get()
  @RequirePermissions('counselor:view')
  @ApiOperation({ summary: '咨询师审核列表' })
  list(@Query() query: ListCounselorsQueryDto) {
    return this.counselorService.list(query);
  }

  @Get(':counselorId')
  @RequirePermissions('counselor:view')
  @ApiOperation({ summary: '咨询师详情' })
  detail(@Param('counselorId') counselorId: string) {
    return this.counselorService.detail(counselorId);
  }

  @Get(':counselorId/credential')
  @RequirePermissions('system:sensitive:view')
  @ApiOperation({ summary: '证件明文查看（敏感，仅平台管理员）' })
  credential(
    @Param('counselorId') counselorId: string,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.credential(counselorId, operator, meta);
  }

  @Post(':counselorId/approve')
  @RequirePermissions('counselor:review:approve')
  @ApiOperation({ summary: '审核通过（自动建租户与账号）' })
  approve(
    @Param('counselorId') counselorId: string,
    @Body() dto: ReviewCounselorDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.approve(counselorId, dto, operator, meta);
  }

  @Post(':counselorId/reject')
  @RequirePermissions('counselor:review:approve')
  @ApiOperation({ summary: '驳回入驻/续期' })
  reject(
    @Param('counselorId') counselorId: string,
    @Body() dto: ReviewCounselorDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.reject(counselorId, dto, operator, meta);
  }

  @Post(':counselorId/suspend')
  @RequirePermissions('counselor:manage')
  @ApiOperation({ summary: '停用/恢复咨询师' })
  suspend(
    @Param('counselorId') counselorId: string,
    @Body() dto: SuspendCounselorDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.setSuspended(counselorId, dto, operator, meta);
  }
}

@ApiTags('运营系统 · 服务审核（Z7）')
@Controller('o/services')
export class OfferingAdminController {
  constructor(private readonly counselorService: CounselorService) {}

  @Get()
  @RequirePermissions('offering:review')
  @ApiOperation({ summary: '服务审核列表' })
  list(@Query() query: ListOfferingsQueryDto) {
    return this.counselorService.listOfferings(query);
  }

  @Post(':offeringId/approve')
  @RequirePermissions('offering:review')
  @ApiOperation({ summary: '服务审核通过' })
  approve(
    @Param('offeringId') offeringId: string,
    @Body() dto: ReviewOfferingDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.reviewOffering(offeringId, 'approve', dto, operator, meta);
  }

  @Post(':offeringId/reject')
  @RequirePermissions('offering:review')
  @ApiOperation({ summary: '服务审核驳回' })
  reject(
    @Param('offeringId') offeringId: string,
    @Body() dto: ReviewOfferingDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.reviewOffering(offeringId, 'reject', dto, operator, meta);
  }

  @Post(':offeringId/offline')
  @RequirePermissions('offering:review')
  @ApiOperation({ summary: '平台下架服务' })
  offline(
    @Param('offeringId') offeringId: string,
    @Body() dto: ReviewOfferingDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.counselorService.reviewOffering(offeringId, 'offline', dto, operator, meta);
  }
}

@ApiTags('C 端 · 咨询师与服务目录（C4）')
@Controller('c')
export class CatalogPublicController {
  constructor(private readonly counselorService: CounselorService) {}

  @Public()
  @Get('counselors')
  @ApiOperation({ summary: '首页咨询师卡片（仅生效中）' })
  counselors() {
    return this.counselorService.publicCounselors();
  }

  @Public()
  @Get('services')
  @ApiOperation({ summary: '已上架服务列表（可按咨询师过滤）' })
  services(
    @Query('counselorId') counselorId?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.counselorService.publicServices({
      counselorId,
      page: Number(page ?? 1),
      pageSize: Number(pageSize ?? 20),
    });
  }
}
