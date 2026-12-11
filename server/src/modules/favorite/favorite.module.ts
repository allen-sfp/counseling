import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BizUserFavorite } from '../../database/entities/business-favorite.entity';
import { BizQuiz } from '../../database/entities/miniapp-quiz.entities';
import { BizScale } from '../../database/entities/business-assessment.entities';
import { FavoriteController } from './favorite.controller';
import { FavoriteService } from './favorite.service';

@Module({
  imports: [TypeOrmModule.forFeature([BizUserFavorite, BizQuiz, BizScale])],
  controllers: [FavoriteController],
  providers: [FavoriteService],
  exports: [FavoriteService],
})
export class FavoriteModule {}
