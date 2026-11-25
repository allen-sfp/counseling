import { CryptoService } from './crypto.service';

describe('CryptoService', () => {
  const service = new CryptoService('dev-32-bytes-encryption-key-0001', 'dev_hash_secret_change_me');

  it('加密后可解密还原（AES-256-GCM）', () => {
    const encrypted = service.encrypt('13800138000');
    expect(Buffer.isBuffer(encrypted)).toBe(true);
    expect(encrypted.toString('utf8')).not.toContain('13800138000');
    expect(service.decrypt(encrypted)).toBe('13800138000');
  });

  it('同一明文两次加密密文不同（随机 IV）', () => {
    expect(service.encrypt('13800138000').equals(service.encrypt('13800138000'))).toBe(false);
  });

  it('密文被篡改时解密失败（认证标签校验）', () => {
    const encrypted = service.encrypt('13800138000');
    encrypted[encrypted.length - 1] ^= 0xff;
    expect(() => service.decrypt(encrypted)).toThrow();
  });

  it('哈希稳定且不可逆（用于等值检索）', () => {
    expect(service.hash('13800138000')).toBe(service.hash('13800138000'));
    expect(service.hash('13800138000')).not.toBe(service.hash('13800138001'));
    expect(service.hash('13800138000')).toHaveLength(64);
  });

  it('手机号脱敏符合 7.3 展示规则', () => {
    expect(service.maskPhone('13800138000')).toBe('138****8000');
    expect(service.maskPhone('123')).toBe('***');
  });
});
