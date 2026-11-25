export const IS_PUBLIC_KEY = 'seeksoul:is_public';

/**
 * 标记无需登录即可访问的接口（C 端游客态可浏览公开内容，技术方案 5.1）。
 * 默认全局鉴权，显式开放。
 */
import { SetMetadata } from '@nestjs/common';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
