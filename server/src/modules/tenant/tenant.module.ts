import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysTenant } from '../../database/entities/sys-tenant.entity';
import { TenantAdminController } from './tenant.controller';
import { TenantService } from './tenant.service';

@Module({
  imports: [TypeOrmModule.forFeature([SysTenant])],
  controllers: [TenantAdminController],
  providers: [TenantService],
  exports: [TenantService],
})
export class TenantModule {}
