import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'crypto';

const IV_LENGTH = 12;
const TAG_LENGTH = 16;

/**
 * 敏感字段加解密（技术方案 7.2）：
 * - 可逆数据（手机号、证件号、档案笔记）AES-256-GCM，密文自带 IV 与认证标签；
 * - 检索列用 HMAC-SHA256 派生的哈希，保证等值查询可用且不可逆。
 */
@Injectable()
export class CryptoService {
  private readonly key: Buffer;
  private readonly hashSecret: string;

  constructor(encryptionKey: string, hashSecret: string) {
    this.key = createHash('sha256').update(encryptionKey).digest();
    this.hashSecret = hashSecret;
  }

  encrypt(plaintext: string): Buffer {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  }

  decrypt(payload: Buffer): string {
    if (payload.length <= IV_LENGTH + TAG_LENGTH) {
      throw new Error('密文长度非法');
    }
    const iv = payload.subarray(0, IV_LENGTH);
    const tag = payload.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const data = payload.subarray(IV_LENGTH + TAG_LENGTH);

    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  }

  hash(value: string): string {
    return createHmac('sha256', this.hashSecret).update(value).digest('hex');
  }

  /** 展示脱敏：138****5678（技术方案 7.3） */
  maskPhone(phone: string): string {
    if (phone.length < 7) {
      return '*'.repeat(phone.length);
    }
    return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
  }
}
