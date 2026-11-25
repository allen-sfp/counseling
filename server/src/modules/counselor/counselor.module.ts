import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizCounselor } from '../../database/entities/business-counselor.entities';
import { BizServiceOffering } from '../../database/entities/business-order.entities';
import { AuditModule } from '../audit/audit.module';
import { PermissionModule } from '../permission/permission.module';
import { TenantModule } from '../tenant/tenant.module';
import { UserModule } from '../user/user.module';
import {
  CatalogPublicController,
  CounselorAdminController,
  CounselorSelfController,
  OfferingAdminController,
  OfferingSelfController,
} from './counselor.controller';
import { CounselorService } from './counselor.service';

/**
 * 咨询师资质与服务上架（G3/Z6/O1/Z7/C4）。
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([BizCounselor, BizServiceOffering]),
    AuditModule,
    UserModule,
    TenantModule,
    PermissionModule,
  ],
  controllers: [
    CounselorSelfController,
    OfferingSelfController,
    CounselorAdminController,
    OfferingAdminController,
    CatalogPublicController,
  ],
  providers: [CounselorService],
  exports: [CounselorService],
})
export class CounselorModule {}
