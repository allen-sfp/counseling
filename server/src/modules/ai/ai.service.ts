import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthPrincipal } from '../../common/types/auth-principal';
import { generateId, IdPrefix } from '../../common/utils/id.util';
import { RequestMeta } from '../../common/utils/request-meta.util';
import { BizRiskEvent } from '../../database/entities/miniapp-quiz.entities';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../shared/notification.service';
import { AiChatDto, AiHistoryDto } from './ai.dto';
import {
  AI_CRISIS_REPLY,
  AI_DISCLAIMER,
  AI_REFUSAL,
  AiBlockCategory,
  AiSafetyService,
} from './ai-safety';

interface AiConfig {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  timeoutMs: number;
  mock: boolean;
}

export interface AiHandoffView {
  enabled: boolean;
  title: string;
  actionLabel: string;
  note: string;
}

export interface AiChatView {
  sessionId: string;
  reply: string;
  blocked: boolean;
  category: AiBlockCategory | null;
  handoff: AiHandoffView | null;
  disclaimer: string;
  mock: boolean;
}

const HANDOFF: AiHandoffView = {
  enabled: true,
  title: '建议联系咨询师',
  actionLabel: '看看咨询师',
  note: 'AI 助手已生成人工转介线索，可继续由持证咨询师评估与支持。',
};

const SYSTEM_PROMPT = [
  '你是「拾光心理」的 AI 助手，只在心理与情感支持范围内陪伴用户：倾听、命名情绪、接纳、温和提问、可执行的自我照顾建议，并在需要时鼓励寻求专业帮助。',
  '严禁讨论政治、色情、暴力、违法与自伤/自杀方法；严禁做诊断、开药、承诺疗效或替代咨询师。',
  '遇到自伤、自杀等高风险表达时，不追问细节，不提供方法，只表达关心并引导联系身边可信的人、12356 心理援助热线或 110/120。',
  '回复用简体中文，语气温和、简短，不超过 180 字，不说教，不贴标签。',
].join('\n');

/**
 * AI 助手（MVP）：
 * - 密钥只在服务端，前端不接触；
 * - 单次会话上下文仅在请求中传递，不落库、不保存长期记忆；
 * - 输入/输出双向安全扫描；高风险强制转人工并留痕。
 */
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly cfg: AiConfig;

  constructor(
    config: ConfigService,
    private readonly safety: AiSafetyService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
    @InjectRepository(BizRiskEvent) private readonly risks: Repository<BizRiskEvent>,
  ) {
    this.cfg = config.getOrThrow<AiConfig>('ai');
  }

  async chat(dto: AiChatDto, principal: AuthPrincipal, meta?: RequestMeta): Promise<AiChatView> {
    const sessionId = dto.sessionId?.trim() || generateId(IdPrefix.aiSession);
    const input = this.safety.scanInput(dto.message);

    // 高风险优先：不调用模型，直接给危机话术 + 转人工卡片
    if (input.crisis) {
      await this.recordCrisis(sessionId, principal, input.hits, meta);
      return this.view(sessionId, AI_CRISIS_REPLY, true, 'crisis', HANDOFF);
    }
    if (input.blocked && input.category) {
      return this.view(sessionId, AI_REFUSAL[input.category as Exclude<AiBlockCategory, 'crisis'>], true, input.category, null);
    }

    const raw = await this.callModel(dto.message, dto.history ?? []);
    const output = this.safety.scanOutput(raw);
    if (output.blocked && output.category === 'crisis') {
      await this.recordCrisis(sessionId, principal, output.hits, meta);
      return this.view(sessionId, AI_CRISIS_REPLY, true, 'crisis', HANDOFF);
    }
    if (output.blocked && output.category) {
      return this.view(
        sessionId,
        AI_REFUSAL[output.category as Exclude<AiBlockCategory, 'crisis'>],
        true,
        output.category,
        null,
      );
    }
    return this.view(sessionId, raw, false, null, null);
  }

  private view(
    sessionId: string,
    reply: string,
    blocked: boolean,
    category: AiBlockCategory | null,
    handoff: AiHandoffView | null,
  ): AiChatView {
    return { sessionId, reply, blocked, category, handoff, disclaimer: AI_DISCLAIMER, mock: this.cfg.mock };
  }

  private async callModel(message: string, history: AiHistoryDto[]): Promise<string> {
    if (this.cfg.mock) return this.mockReply(message);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.cfg.timeoutMs);
    try {
      const response = await fetch(`${this.cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: this.cfg.model,
          temperature: 0.7,
          max_tokens: 320,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            ...history.map((item) => ({ role: item.role, content: item.content })),
            { role: 'user', content: message },
          ],
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`LLM HTTP ${response.status}`);
      const json = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = json.choices?.[0]?.message?.content?.trim();
      return content || this.mockReply(message);
    } catch (error) {
      this.logger.warn(`AI 模型调用失败，降级为安全规则回复：${(error as Error).message}`);
      return this.mockReply(message);
    } finally {
      clearTimeout(timer);
    }
  }

  /** 无密钥/模型不可用时的安全兜底：不越界、不给诊断、不承诺疗效 */
  private mockReply(message: string): string {
    if (/焦虑|紧张|担心|压力|心慌/.test(message)) {
      return '听起来你最近一直绷着，脑子很难真正休息。我们先不急着解决全部问题：把此刻最让你焦虑的一件事说出来，我陪你把它拆小一点。';
    }
    if (/失眠|睡不着|熬夜|早醒/.test(message)) {
      return '睡不好真的很消耗人。今晚可以先试一件小事：睡前半小时放下手机，写下脑子里最吵的三句话，把它们暂时放在纸上。';
    }
    if (/伴侣|对象|老公|老婆|男朋友|女朋友|沟通|吵架/.test(message)) {
      return '亲密关系里的委屈常常不是一件事，而是很多次没被听见。你愿意说说，最近哪一次对话让你最难受吗？';
    }
    if (/孤独|没人懂|难过|低落|委屈|哭/.test(message)) {
      return '我在这里陪你。你不用马上好起来，也不用把感受讲得很有条理。先告诉我，今天最让你难受的是哪一刻？';
    }
    if (/工作|上班|领导|同事|学习|考试/.test(message)) {
      return '听起来外部压力已经影响到你的状态了。我们可以先分一下：哪些是你能控制的，哪些需要边界或求助。你想从哪部分开始？';
    }
    return '我在听。你可以慢慢说，最近最想被理解的是什么？我会陪你先把感受理清楚。';
  }

  /** 高风险转人工线索：复用 biz_risk_event（不存聊天原文）+ 站内通知 + 审计 */
  private async recordCrisis(
    sessionId: string,
    principal: AuthPrincipal,
    hits: string[],
    meta?: RequestMeta,
  ): Promise<void> {
    try {
      await this.risks.save(
        this.risks.create({
          tenantId: principal.tid || 'platform',
          sessionId,
          userId: principal.sub,
          quizId: null,
          triggerRule: 'ai.crisis_detected',
          level: 'high',
          action: 'handoff_counselor',
        }),
      );
      await this.notifications.push({
        userId: principal.sub,
        tenantId: principal.tid || undefined,
        type: 'ai_handoff',
        title: 'AI 助手已为你转接人工支持',
        content: '你刚才提到让自己担心的内容，建议尽快联系咨询师或拨打 12356。点击查看咨询师。',
        refType: 'ai_session',
        refId: sessionId,
      });
      await this.audit.record({
        actor: principal.sub,
        action: 'ai.crisis_detected',
        result: 'success',
        tenantId: principal.tid || '',
        target: sessionId,
        after: { hits, action: 'handoff_counselor' },
        ...(meta ?? {}),
      });
    } catch (error) {
      this.logger.warn(`AI 高风险留痕失败 session=${sessionId}：${(error as Error).message}`);
    }
  }
}
