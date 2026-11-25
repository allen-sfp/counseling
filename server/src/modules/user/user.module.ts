import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SysUserIdentity } from '../../database/entities/sys-user-identity.entity';
import { SysUser } from '../../database/entities/sys-user.entity';
import { UserService } from './user.service';

@Module({
  imports: [TypeOrmModule.forFeature([SysUser, SysUserIdentity])],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
