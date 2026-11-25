import { DataSource } from 'typeorm';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { BizScale } from '../entities/business-assessment.entities';
import { BizSku } from '../entities/business-order.entities';

/** 价格阶梯 SKU（P2）：免费测评 → 9.9 体验 → 29.9 标准 → 199 深度 → 3000 锚点 */
const SKUS: Omit<BizSku, 'id' | 'skuId' | 'createdAt' | 'updatedAt'>[] = [
  {
    code: 'FREE_ASSESS',
    name: '免费心理测评',
    type: 'assessment',
    refId: null,
    level: 'free',
    priceCent: 0,
    originalPriceCent: null,
    description: '抑郁/压力自评，快速了解当前状态',
    status: 'active',
    sort: 10,
  },
  {
    code: 'GAD7_REPORT',
    name: '焦虑测评深度报告',
    type: 'assessment',
    refId: null,
    level: 'trial',
    priceCent: 990,
    originalPriceCent: 1990,
    description: 'GAD-7 完整报告 + 分档解读与调节建议',
    status: 'active',
    sort: 20,
  },
  {
    code: 'TRIAL_99',
    name: '首次咨询体验（50 分钟）',
    type: 'service',
    refId: null,
    level: 'trial',
    priceCent: 990,
    originalPriceCent: 1990,
    description: '新用户专享，匹配持证咨询师首次访谈',
    status: 'active',
    sort: 30,
  },
  {
    code: 'STANDARD_299',
    name: '标准咨询单次（50 分钟）',
    type: 'service',
    refId: null,
    level: 'standard',
    priceCent: 2990,
    originalPriceCent: 3990,
    description: '按需预约，支持视频/语音/文字',
    status: 'active',
    sort: 40,
  },
  {
    code: 'PREMIUM_1990',
    name: '深度咨询套餐（6 次）',
    type: 'service',
    refId: null,
    level: 'premium',
    priceCent: 19900,
    originalPriceCent: 23940,
    description: '6 次系统咨询 + 测评跟踪 + 专属方案',
    status: 'active',
    sort: 50,
  },
  {
    code: 'ANCHOR_300000',
    name: '私人定制年度陪伴',
    type: 'membership',
    refId: null,
    level: 'anchor',
    priceCent: 300000,
    originalPriceCent: null,
    description: '全年 1v1 陪伴、危机干预与家庭支持',
    status: 'active',
    sort: 60,
  },
  {
    code: 'GOODS_INCENSE',
    name: '冥想专用香',
    type: 'goods',
    refId: null,
    level: 'standard',
    priceCent: 6900,
    originalPriceCent: 9900,
    description: '告别焦虑内耗，为冥想练习营造安静的仪式感',
    status: 'active',
    sort: 70,
  },
];

/** SKU 种子（P2）：按 code 幂等；焦虑报告 SKU 绑定 GAD7 量表 */
export async function seedSkus(dataSource: DataSource): Promise<void> {
  const skus = dataSource.getRepository(BizSku);
  const gad7 = await dataSource.getRepository(BizScale).findOne({ where: { code: 'GAD7' } });
  for (const item of SKUS) {
    const exists = await skus.findOne({ where: { code: item.code } });
    if (exists) {
      continue;
    }
    await skus.save(
      skus.create({
        ...item,
        skuId: generateId(IdPrefix.sku),
        refId: item.code === 'GAD7_REPORT' ? (gad7?.scaleId ?? null) : item.refId,
      }),
    );
  }
}
