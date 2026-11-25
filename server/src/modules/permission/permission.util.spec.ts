import { matchResourcePath } from './permission.util';

describe('matchResourcePath（A5-01 接口登记匹配）', () => {
  it('精确路径命中', () => {
    expect(matchResourcePath('/api/o/roles', '/api/o/roles')).toBe(true);
    expect(matchResourcePath('/api/o/roles', '/api/o/permissions')).toBe(false);
  });

  it('段数不同不命中', () => {
    expect(matchResourcePath('/api/o/roles', '/api/o/roles/operator')).toBe(false);
    expect(matchResourcePath('/api/o/audit-logs', '/api/o/audit-logs/export')).toBe(false);
  });

  it(':param 占位命中任意单段', () => {
    expect(matchResourcePath('/api/o/roles/:code', '/api/o/roles/operator')).toBe(true);
    expect(matchResourcePath('/api/o/roles/:code/permissions', '/api/o/roles/operator/permissions')).toBe(true);
    expect(matchResourcePath('/api/o/roles/:code', '/api/o/roles')).toBe(false);
    expect(matchResourcePath('/api/o/roles/:code', '/api/o/roles/a/b')).toBe(false);
  });

  it('忽略查询串与末尾斜杠', () => {
    expect(matchResourcePath('/api/o/roles', '/api/o/roles?page=1')).toBe(true);
    expect(matchResourcePath('/api/o/roles/', '/api/o/roles')).toBe(true);
  });
});
