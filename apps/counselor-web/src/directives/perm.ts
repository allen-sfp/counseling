import { watch, type Directive } from 'vue';
import { useAuthStore } from '@/stores/auth';

const stops = new WeakMap<HTMLElement, () => void>();

/**
 * 按钮级权限指令（A3-02/A4-03）：`v-perm="'settlement:withdraw'"`；
 * 无权限时隐藏元素，权限版本变化后自动同步可见性（A4-05 即时生效）。
 */
export const permDirective: Directive<HTMLElement, string | string[]> = {
  mounted(el, binding) {
    const auth = useAuthStore();
    const apply = (): void => {
      el.style.display = auth.can(binding.value) ? '' : 'none';
    };
    apply();
    stops.set(
      el,
      watch(() => auth.user?.permVer, apply),
    );
  },
  unmounted(el) {
    stops.get(el)?.();
    stops.delete(el);
  },
};
