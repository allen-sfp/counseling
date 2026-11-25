<template>
  <div class="perm-tree">
    <div class="tree-head">
      <el-checkbox
        :model-value="allChecked"
        :indeterminate="indeterminate"
        @change="toggleAll"
      >
        全选
      </el-checkbox>
      <span class="count">已选 {{ modelValue.length }} / {{ visible.length }}</span>
    </div>

    <div v-for="group in groups" :key="group.key" class="group">
      <div class="group-head">
        <span>{{ group.label }}</span>
        <el-button link type="primary" size="small" @click="toggleGroup(group.items)">
          全选本组
        </el-button>
      </div>
      <el-checkbox-group :model-value="modelValue" class="checks" @update:model-value="onChange">
        <el-checkbox v-for="perm in group.items" :key="perm.code" :value="perm.code">
          <span class="perm-name">{{ perm.name }}</span>
          <span class="perm-code">{{ perm.code }}</span>
          <el-tag v-if="perm.builtIn" size="small" effect="plain" type="info">预置</el-tag>
        </el-checkbox>
      </el-checkbox-group>
    </div>

    <el-empty v-if="visible.length === 0" description="暂无可授权的权限点" :image-size="60" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { PermissionSystem, PermissionView } from '@/api/permission';

const props = defineProps<{
  modelValue: string[];
  permissions: PermissionView[];
  system?: PermissionSystem;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>();

const visible = computed(() =>
  props.permissions.filter((item) => !props.system || item.system === props.system),
);
const allCodes = computed(() => visible.value.map((item) => item.code));
const allChecked = computed(
  () => allCodes.value.length > 0 && allCodes.value.every((code) => props.modelValue.includes(code)),
);
const indeterminate = computed(() => {
  const selected = allCodes.value.filter((code) => props.modelValue.includes(code)).length;
  return selected > 0 && selected < allCodes.value.length;
});

const groups = computed(() =>
  [
    {
      key: 'menu',
      label: '菜单级权限（决定菜单可见性，A3-01）',
      items: visible.value.filter((item) => item.level === 'menu'),
    },
    {
      key: 'action',
      label: '操作级权限（决定按钮与接口，A3-01）',
      items: visible.value.filter((item) => item.level === 'action'),
    },
  ].filter((group) => group.items.length > 0),
);

function onChange(value: (string | number)[]): void {
  emit(
    'update:modelValue',
    value.map((item) => String(item)),
  );
}

function toggleAll(checked: boolean | string | number): void {
  emit('update:modelValue', checked ? [...allCodes.value] : []);
}

function toggleGroup(items: PermissionView[]): void {
  const codes = items.map((item) => item.code);
  const fullySelected = codes.every((code) => props.modelValue.includes(code));
  const next = fullySelected
    ? props.modelValue.filter((code) => !codes.includes(code))
    : [...new Set([...props.modelValue, ...codes])];
  emit('update:modelValue', next);
}
</script>

<style scoped>
.perm-tree {
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 12px 14px;
  background: #fffdfa;
  max-height: 360px;
  overflow-y: auto;
}

.tree-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
}

.count {
  font-size: 12px;
  color: var(--ink3);
}

.group {
  padding-top: 10px;
}

.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 700;
  color: var(--ink2);
  margin-bottom: 4px;
}

.checks {
  display: grid;
  gap: 2px;
}

.checks :deep(.el-checkbox) {
  height: auto;
  margin-right: 0;
  padding: 3px 0;
}

.perm-name {
  font-size: 12.5px;
}

.perm-code {
  margin-left: 8px;
  font-size: 11px;
  color: var(--ink3);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
</style>
