import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorCode } from '../../common/constants/error-code';
import { BusinessException } from '../../common/exceptions/business.exception';
import { IdPrefix, generateId } from '../../common/utils/id.util';
import { normalizePage, pageResult, PageResult } from '../../common/utils/page.util';
import { SysTenant } from '../../database/entities/sys-tenant.entity';
import { ListTenantsQueryDto } from './tenant.dto';

/**
 * 租户服务（G-01）：咨询师入驻审核通过时建租户（G-29），
 * 所有业务查询的租户上下文由此校验合法性。
 */
@Injectable()
export class TenantService {
  constructor(@InjectRepository(SysTenant) private readonly tenants: Repository<SysTenant>) {}

  findByTenantId(tenantId: string): Promise<SysTenant | null> {
    return this.tenants.findOne({ where: { tenantId } });
  }

  findByOwner(ownerUserId: string): Promise<SysTenant | null> {
    return this.tenants.findOne({ where: { ownerUserId } });
  }

  /** 运营后台租户列表（O1）：入驻审核通过自动创建，此处只读查询 */
  async list(query: ListTenantsQueryDto): Promise<PageResult<SysTenant>> {
    const { page, pageSize } = normalizePage(query.page, query.pageSize);
    const qb = this.tenants.createQueryBuilder('t');
    if (query.keyword) {
      qb.andWhere('(t.name LIKE :kw OR t.ownerUserId = :exact OR t.tenantId = :exact)', {
        kw: `%${query.keyword}%`,
        exact: query.keyword,
      });
    }
    const [items, total] = await qb
      .orderBy('t.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return pageResult(items, total, page, pageSize);
  }

  async createForCounselor(ownerUserId: string, name: string): Promise<SysTenant> {
    const existing = await this.findByOwner(ownerUserId);
    if (existing) {
      return existing;
    }
    const tenant = this.tenants.create({
      tenantId: generateId(IdPrefix.tenant),
      ownerUserId,
      name,
      status: 'active',
    });
    return this.tenants.save(tenant);
  }

  async assertActive(tenantId: string): Promise<SysTenant> {
    const tenant = await this.findByTenantId(tenantId);
    if (!tenant) {
      throw new BusinessException(ErrorCode.TENANT_NOT_FOUND, '租户不存在');
    }
    if (tenant.status !== 'active') {
      throw new BusinessException(ErrorCode.FORBIDDEN, '租户已停用');
    }
    return tenant;
  }
}
