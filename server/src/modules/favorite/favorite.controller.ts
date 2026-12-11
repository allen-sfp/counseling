import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { FavoriteCreateDto } from './favorite.dto';
import { FavoriteService } from './favorite.service';

@ApiTags('小程序 · 我的收藏')
@ApiBearerAuth()
@Controller('c/favorites')
export class FavoriteController {
  constructor(private readonly favorite: FavoriteService) {}

  @Post()
  @ApiOperation({ summary: '收藏测评（幂等，重复收藏不报错）' })
  add(@Body() dto: FavoriteCreateDto, @CurrentUser() principal: AuthPrincipal) {
    return this.favorite.add(dto.quizId, principal);
  }

  @Delete(':quizId')
  @ApiOperation({ summary: '取消收藏（幂等）' })
  remove(@Param('quizId') quizId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.favorite.remove(quizId, principal);
  }

  @Get()
  @ApiOperation({ summary: '收藏列表（按收藏时间倒序）' })
  list(@CurrentUser() principal: AuthPrincipal) {
    return this.favorite.list(principal);
  }

  @Get('status/:quizId')
  @ApiOperation({ summary: '查询某测评是否已收藏（详情页星标回显）' })
  status(@Param('quizId') quizId: string, @CurrentUser() principal: AuthPrincipal) {
    return this.favorite.status(quizId, principal);
  }
}
