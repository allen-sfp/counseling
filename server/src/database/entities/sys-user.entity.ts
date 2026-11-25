import { Column, CreateDateColumn, DeleteDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export type UserStatus = 'active' | 'disabled';

/**
 * 全局用户主数据（G-26~G-28）。
 * 索引与约束统一在迁移脚本中定义（synchronize 永远关闭）。
 */
@Entity('sys_user')
export class SysUser {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  /** 对外唯一用户 ID（u_xxx），三系统共用 */
  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'openid', type: 'varchar', length: 64, nullable: true })
  openid: string | null;

  @Column({ name: 'union_id', type: 'varchar', length: 64, nullable: true })
  unionId: string | null;

  /** 手机号 AES-256-GCM 密文；默认不查出，按需 addSelect */
  @Column({ name: 'phone_enc', type: 'varbinary', length: 256, nullable: true, select: false })
  phoneEnc: Buffer | null;

  /** 手机号 HMAC 哈希，等值检索（G-27/G-30） */
  @Column({ name: 'phone_hash', type: 'varchar', length: 64, nullable: true })
  phoneHash: string | null;

  @Column({ name: 'nickname', type: 'varchar', length: 64, nullable: true })
  nickname: string | null;

  @Column({ name: 'avatar_url', type: 'varchar', length: 512, nullable: true })
  avatarUrl: string | null;

  @Column({ name: 'status', type: 'varchar', length: 16, default: 'active' })
  status: UserStatus;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'datetime', nullable: true })
  deletedAt: Date | null;
}
