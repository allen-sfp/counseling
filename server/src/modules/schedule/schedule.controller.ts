import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  BatchCreateSlotsDto,
  BookSlotDto,
  CancelAppointmentDto,
  CompleteAppointmentDto,
  CreateSlotDto,
  ListAppointmentsQueryDto,
  ListSlotsQueryDto,
} from './schedule.dto';
import { ScheduleService } from './schedule.service';

@ApiTags('咨询师端 · 排班（Z4/G6）')
@ApiBearerAuth()
@Controller('z/schedules')
export class CounselorScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get('slots')
  @ApiOperation({ summary: '我的排班表（默认未来 14 天）' })
  slots(@CurrentUser() principal: AuthPrincipal, @Query() query: ListSlotsQueryDto) {
    return this.schedule.mySlots(principal, query);
  }

  @Post('slots')
  @ApiOperation({ summary: '新建时段（重叠拒绝）' })
  create(
    @Body() dto: CreateSlotDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.schedule.createSlot(dto, principal, meta);
  }

  @Post('slots/batch')
  @ApiOperation({ summary: '按日期批量生成时段' })
  batch(
    @Body() dto: BatchCreateSlotsDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.schedule.batchCreateSlots(dto, principal, meta);
  }

  @Post('slots/:slotId/close')
  @ApiOperation({ summary: '关闭时段（已有预约时拒绝）' })
  close(
    @Param('slotId') slotId: string,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.schedule.closeSlot(slotId, principal, meta);
  }
}

@ApiTags('咨询师端 · 预约管理（Z1/Z4）')
@ApiBearerAuth()
@Controller('z/appointments')
export class CounselorAppointmentController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get()
  @ApiOperation({ summary: '我的预约列表（含来访者档案摘要）' })
  list(@CurrentUser() principal: AuthPrincipal, @Query() query: ListAppointmentsQueryDto) {
    return this.schedule.counselorAppointments(principal, query);
  }

  @Post(':appointmentId/complete')
  @ApiOperation({ summary: '咨询完成/爽约确认' })
  complete(
    @Param('appointmentId') appointmentId: string,
    @Body() dto: CompleteAppointmentDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.schedule.completeAppointment(appointmentId, dto, principal, meta);
  }

  @Post(':appointmentId/cancel')
  @ApiOperation({ summary: '咨询师取消预约（释放时段并联动退款）' })
  cancel(
    @Param('appointmentId') appointmentId: string,
    @Body() dto: CancelAppointmentDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.schedule.cancelAppointment(appointmentId, dto, principal, meta, 'counselor');
  }
}

@ApiTags('C 端 · 可约时段（C3）')
@Controller('c/slots')
export class ClientSlotController {
  constructor(private readonly schedule: ScheduleService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: '咨询师可约时段（无需登录）' })
  list(@Query() query: ListSlotsQueryDto) {
    return this.schedule.publicSlots(query);
  }
}

@ApiTags('C 端 · 我的预约（C3）')
@ApiBearerAuth()
@Controller('c/appointments')
export class ClientAppointmentController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get()
  @ApiOperation({ summary: '我的预约列表' })
  mine(@CurrentUser() principal: AuthPrincipal) {
    return this.schedule.myAppointments(principal);
  }

  @Post()
  @ApiOperation({ summary: '预约下单（生成待支付订单）' })
  book(
    @Body() dto: BookSlotDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.schedule.book(dto, principal, meta);
  }

  @Post(':appointmentId/cancel')
  @ApiOperation({ summary: '取消预约（开始前 2 小时外可自助取消）' })
  cancel(
    @Param('appointmentId') appointmentId: string,
    @Body() dto: CancelAppointmentDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.schedule.cancelAppointment(appointmentId, dto, principal, meta, 'client');
  }
}
