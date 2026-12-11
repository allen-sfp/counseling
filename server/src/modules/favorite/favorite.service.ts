import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BizUserFavorite } from '../../database/entities/business-favorite.entity';
import { BizQuiz } from '../../database/entities/miniapp-quiz.entities';
import { BizScale } from '../../database/entities/business-assessment.entities';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { IdPrefix, generateId } from '../../common/utils/id.util';

interface QuizSnapshot {
  name: string;
  kind: string;
  coverUrl: string | null;
  description: string | null;
  questionCount: number;
}

@Injectable()
export class FavoriteService {
  constructor(
    @InjectRepository(BizUserFavorite)
    private readonly favorites: Repository<BizUserFavorite>,
    @InjectRepository(BizQuiz)
    private readonly quizzes: Repository<BizQuiz>,
    @InjectRepository(BizScale)
    private readonly scales: Repository<BizScale>,
  ) {}

  /** 查测评快照：先趣味题（quiz_id），再量表（code） */
  private async snapshot(quizId: string): Promise<QuizSnapshot | null> {
    const quiz = await this.quizzes.findOne({ where: { quizId } });
    if (quiz) {
      return {
        name: quiz.name,
        kind: quiz.kind,
        coverUrl: quiz.coverUrl ?? null,
        description: null,
        questionCount: quiz.questionCount,
      };
    }
    const scale = await this.scales.findOne({ where: { code: quizId } });
    if (scale) {
      return {
        name: scale.name,
        kind: 'scale',
        coverUrl: null,
        description: scale.description ?? null,
        questionCount: scale.questionCount,
      };
    }
    return null;
  }

  /** 收藏（幂等）：已收藏则直接返回 favorited=true，不重复插入 */
  async add(quizId: string, principal: AuthPrincipal) {
    const userId = principal.sub;
    if (!userId) return { favorited: false, reason: '需要登录后收藏' };

    const existing = await this.favorites.findOne({ where: { userId, quizId } });
    if (existing) return { favorited: true, favoriteId: existing.favoriteId };

    const snap = await this.snapshot(quizId);
    if (!snap) return { favorited: false, reason: '测评不存在或已下架' };

    const favoriteId = generateId(IdPrefix.favorite);
    try {
      await this.favorites.save(
        this.favorites.create({
          favoriteId,
          tenantId: principal.tid || 'platform',
          userId,
          quizId,
          ...snap,
        }),
      );
      return { favorited: true, favoriteId };
    } catch {
      // 并发下唯一索引冲突：以库内已有记录为准
      const row = await this.favorites.findOne({ where: { userId, quizId } });
      return { favorited: true, favoriteId: row?.favoriteId ?? favoriteId };
    }
  }

  /** 取消收藏（幂等） */
  async remove(quizId: string, principal: AuthPrincipal) {
    const userId = principal.sub;
    if (userId) {
      await this.favorites.delete({ userId, quizId });
    }
    return { favorited: false };
  }

  /** 收藏列表（按收藏时间倒序） */
  async list(principal: AuthPrincipal) {
    const userId = principal.sub;
    if (!userId) return { items: [], total: 0 };
    const rows = await this.favorites.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    const items = rows.map((r) => ({
      quizId: r.quizId,
      name: r.name,
      kind: r.kind,
      coverUrl: r.coverUrl,
      description: r.description,
      questionCount: r.questionCount,
      createdAt: r.createdAt,
    }));
    return { items, total: items.length };
  }

  /** 查询某个测评是否已收藏（详情页星标回显） */
  async status(quizId: string, principal: AuthPrincipal) {
    const userId = principal.sub;
    const favorited = userId
      ? !!(await this.favorites.findOne({ where: { userId, quizId } }))
      : false;
    return { quizId, favorited };
  }
}
