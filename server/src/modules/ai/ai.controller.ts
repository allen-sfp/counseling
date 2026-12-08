import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestMetaParam } from '../../common/decorators/request-meta.decorator';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { AiChatDto } from './ai.dto';
import { AiService } from './ai.service';

@ApiTags('C 端 · AI 助手（心理情感陪伴）')
@ApiBearerAuth()
@Controller('c/ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post('chat')
  @ApiOperation({ summary: '与 AI 助手对话（双向敏感过滤 + 高风险强制转人工）' })
  chat(
    @Body() dto: AiChatDto,
    @CurrentUser() principal: AuthPrincipal,
    @RequestMetaParam() meta: RequestMeta,
  ) {
    return this.ai.chat(dto, principal, meta);
  }
}
