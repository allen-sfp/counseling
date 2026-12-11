import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * 用户收藏（C 端，仅测评）。
 * 存测评快照（名称/类型/封面/题数），收藏列表一次请求即可渲染；
 * 测评下架后收藏记录仍保留，点击时由前端提示。
 */
@Entity('biz_user_favorite')
export class BizUserFavorite {
  @PrimaryGeneratedColumn({ type: 'bigint', unsigned: true })
  id: string;

  @Column({ name: 'tenant_id', type: 'varchar', length: 32, default: 'platform' })
  tenantId: string;

  @Column({ name: 'favorite_id', type: 'varchar', length: 32 })
  favoriteId: string;

  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId: string;

  @Column({ name: 'quiz_id', type: 'varchar', length: 64 })
  quizId: string;

  @Column({ type: 'varchar', length: 128 })
  name: string;

  @Column({ type: 'varchar', length: 16 })
  kind: string;

  @Column({ name: 'cover_url', type: 'varchar', length: 512, nullable: true })
  coverUrl: string | null;

  @Column({ name: 'description', type: 'varchar', length: 512, nullable: true })
  description: string | null;

  @Column({ name: 'question_count', type: 'int', default: 0 })
  questionCount: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
