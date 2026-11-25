import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  BizCareReminder,
  BizClientProfile,
  BizProfileEvent,
} from '../../database/entities/business-counselor.entities';
import { AuditModule } from '../audit/audit.module';
import { ClientController } from './client.controller';
import { ClientService } from './client.service';

/**
 * 来访者档案（C2/Z2）：档案、时间线、标签、加密笔记、关怀提醒。
 */
@Module({
  imports: [TypeOrmModule.forFeature([BizClientProfile, BizProfileEvent, BizCareReminder]), AuditModule],
  controllers: [ClientController],
  providers: [ClientService],
  exports: [ClientService],
})
export class ClientModule {}
