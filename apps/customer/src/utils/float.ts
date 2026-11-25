import { ref } from 'vue';

/**
 * 悬浮营销位关闭状态（C5-03）：关闭后本次会话内保持，
 * 模块级 ref 在应用生命周期内共享，冷启动后恢复展示。
 */
export const floatClosed = ref(false);
