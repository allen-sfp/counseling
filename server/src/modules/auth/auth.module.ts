import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PermissionModule } from '../permission/permission.module';
import { TenantModule } from '../tenant/tenant.module';
import { UserModule } from '../user/user.module';
import { AuthService } from './auth.service';
import { AdminAuthController } from './controllers/admin-auth.controller';
import { ClientAuthController } from './controllers/client-auth.controller';
import { CommonAuthController } from './controllers/common-auth.controller';
import { CounselorAuthController } from './controllers/counselor-auth.controller';
import { SmsService } from './sms.service';
import { WechatClient } from './wechat.client';

@Module({
  imports: [UserModule, TenantModule, AuditModule, PermissionModule],
  controllers: [
    ClientAuthController,
    CounselorAuthController,
    AdminAuthController,
    CommonAuthController,
  ],
  providers: [AuthService, SmsService, WechatClient],
  exports: [AuthService],
})
export class AuthModule {}
