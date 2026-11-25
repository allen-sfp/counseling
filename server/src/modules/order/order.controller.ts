import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import {
  CreateOrderDto,
  ListOrdersQueryDto,
  ListRefundsQueryDto,
  PayCallbackDto,
  RefundApplyDto,
  RefundReviewDto,
} from './order.dto';
import { OrderService } from './order.service';

@ApiTags('C 端 · 商品与订单（C3/P2）')
@ApiBearerAuth()
@Controller('c')
export class OrderClientController {
  constructor(private readonly orders: OrderService) {}

  @Public()
  @Get('skus')
  @ApiOperation({ summary: '价格阶梯 SKU（免费/9.9/29.9/199/3000）' })
  listSkus() {
    return this.orders.listSkus();
  }

  @Get('orders')
  @ApiOperation({ summary: '我的订单' })
  mine(@CurrentUser() principal: AuthPrincipal, @Query() query: ListOrdersQueryDto) {
    return this.orders.myOrders(principal, query);
  }

  @Post('orders')
  @ApiOperation({ summary: '下单（幂等键去重，价格服务端锁定）' })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.orders.create(dto, principal, meta);
  }

  @Get('orders/:orderId')
  @ApiOperation({ summary: '订单详情（含支付与退款流水）' })
  detail(@Param('orderId') orderId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.orders.detail(orderId, principal);
  }

  @Post('orders/:orderId/pay')
  @ApiOperation({ summary: '发起支付（mock 微信收银台参数）' })
  pay(@Param('orderId') orderId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.orders.createPayment(orderId, principal);
  }

  @Post('orders/:orderId/cancel')
  @ApiOperation({ summary: '取消待支付订单' })
  cancel(
    @Param('orderId') orderId: string,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.orders.cancel(orderId, principal, meta);
  }

  @Post('orders/:orderId/refund')
  @ApiOperation({ summary: '申请退款（7 天售后期）' })
  refund(
    @Param('orderId') orderId: string,
    @Body() dto: RefundApplyDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.orders.applyRefund(orderId, dto, principal, meta);
  }

  @Get('refunds')
  @ApiOperation({ summary: '我的退款申请' })
  myRefunds(@CurrentUser() principal: AuthPrincipal) {
    return this.orders.myRefunds(principal);
  }
}

@ApiTags('底座 · 支付回调')
@Controller('g/pay')
export class PayCallbackController {
  constructor(private readonly orders: OrderService) {}

  @Public()
  @Post('callback')
  @ApiOperation({ summary: '微信支付回调（验金额、幂等、触发履约）' })
  callback(@Body() dto: PayCallbackDto, @RequestMetaParam() meta: RequestMeta) {
    return this.orders.payCallback(dto, meta);
  }
}

@ApiTags('运营系统 · 订单与退款（O3）')
@Controller('o')
export class OrderAdminController {
  constructor(private readonly orders: OrderService) {}

  @Get('orders')
  @RequirePermissions('order:view')
  @ApiOperation({ summary: '订单列表' })
  list(@Query() query: ListOrdersQueryDto) {
    return this.orders.adminList(query);
  }

  @Get('orders/export')
  @RequirePermissions('order:export')
  @ApiOperation({ summary: '订单导出（CSV 文本）' })
  export(@Query() query: ListOrdersQueryDto) {
    return this.orders.exportOrders(query);
  }

  @Get('orders/:orderId')
  @RequirePermissions('order:view')
  @ApiOperation({ summary: '订单详情' })
  detail(@Param('orderId') orderId: string) {
    return this.orders.adminDetail(orderId);
  }

  @Get('refunds')
  @RequirePermissions('order:view')
  @ApiOperation({ summary: '退款申请列表' })
  refunds(@Query() query: ListRefundsQueryDto) {
    return this.orders.adminRefunds(query);
  }

  @Post('refunds/:refundId/approve')
  @RequirePermissions('order:refund:approve')
  @ApiOperation({ summary: '退款审批通过（mock 原路退回）' })
  approve(
    @Param('refundId') refundId: string,
    @Body() dto: RefundReviewDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.orders.reviewRefund(refundId, 'approve', dto, operator, meta);
  }

  @Post('refunds/:refundId/reject')
  @RequirePermissions('order:refund:approve')
  @ApiOperation({ summary: '退款驳回' })
  reject(
    @Param('refundId') refundId: string,
    @Body() dto: RefundReviewDto,
    @CurrentUser() operator: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.orders.reviewRefund(refundId, 'reject', dto, operator, meta);
  }
}
