<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>菜单管理</h2>
        <p>菜单须绑定同系统的菜单级权限点，两级菜单结构；预置菜单不可删除，变更即时生效（A4）。</p>
      </div>
      <el-button v-perm="'system:menu:manage'" type="primary" :icon="Plus" @click="openCreate()">
        新建菜单
      </el-button>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-select
          v-model="systemFilter"
          placeholder="所属系统"
          clearable
          style="width: 150px"
          @change="load"
        >
          <el-option label="运营系统" value="admin" />
          <el-option label="咨询师系统" value="counselor" />
        </el-select>
        <el-button @click="load">刷新</el-button>
        <el-button @click="expandAll">{{ expanded ? '收起全部' : '展开全部' }}</el-button>
      </div>

      <el-table
        v-if="tableKey"
        :key="tableKey"
        v-loading="loading"
        :data="menus"
        row-key="code"
        :default-expand-all="expanded"
        :tree-props="{ children: 'children' }"
        stripe
      >
        <el-table-column label="菜单名称" min-width="180">
          <template #default="{ row }">
            <span>{{ row.name }}</span>
            <el-tag v-if="row.builtIn" size="small" effect="plain" type="info" class="tag">
              预置
            </el-tag>
            <el-tag
              v-if="row.status === 'disabled'"
              size="small"
              effect="plain"
              type="danger"
              class="tag"
            >
              停用
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="菜单码" min-width="170">
          <template #default="{ row }"><span class="mono">{{ row.code }}</span></template>
        </el-table-column>
        <el-table-column label="路由" prop="path" min-width="150">
          <template #default="{ row }"><span class="mono">{{ row.path }}</span></template>
        </el-table-column>
        <el-table-column label="绑定权限点" min-width="170">
          <template #default="{ row }">
            <span class="mono">{{ row.permCode }}</span>
          </template>
        </el-table-column>
        <el-table-column label="图标" prop="icon" width="110">
          <template #default="{ row }">{{ row.icon || '--' }}</template>
        </el-table-column>
        <el-table-column label="系统" width="110">
          <template #default="{ row }">
            {{ row.system === 'admin' ? '运营系统' : '咨询师系统' }}
          </template>
        </el-table-column>
        <el-table-column label="排序" prop="sort" width="80" />
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              size="small"
              @click="openCreate(row)"
            >
              新增子菜单
            </el-button>
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button
              v-if="!row.builtIn"
              link
              type="danger"
              size="small"
              @click="remove(row)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editing ? `编辑菜单：${form.code}` : '新建菜单'"
      width="560px"
    >
      <el-form :model="form" label-width="100px">
        <el-form-item label="菜单码" required>
          <el-input
            v-model="form.code"
            :disabled="editing"
            maxlength="96"
            placeholder="如 admin:report"
          />
        </el-form-item>
        <el-form-item label="菜单名称" required>
          <el-input v-model="form.name" maxlength="64" />
        </el-form-item>
        <el-form-item label="路由路径" required>
          <el-input v-model="form.path" maxlength="128" placeholder="如 /reports" />
        </el-form-item>
        <el-form-item label="所属系统" required>
          <el-radio-group v-model="form.system" :disabled="editing" @change="onSystemChange">
            <el-radio value="admin">运营系统</el-radio>
            <el-radio value="counselor">咨询师系统</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="父菜单">
          <el-select
            v-model="form.parentCode"
            clearable
            placeholder="留空表示一级菜单"
            style="width: 100%"
          >
            <el-option
              v-for="item in parentOptions"
              :key="item.code"
              :label="`${item.name}（${item.code}）`"
              :value="item.code"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="权限点" required>
          <el-select
            v-model="form.permCode"
            filterable
            placeholder="仅同系统菜单级权限点（A4-02）"
            style="width: 100%"
          >
            <el-option
              v-for="perm in menuPermissions"
              :key="perm.code"
              :label="`${perm.name}（${perm.code}）`"
              :value="perm.code"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="图标">
          <el-input v-model="form.icon" maxlength="64" placeholder="Element Plus 图标名，如 Setting" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="9999" />
        </el-form-item>
        <el-form-item v-if="editing" label="状态">
          <el-radio-group v-model="form.status">
            <el-radio value="enabled">启用</el-radio>
            <el-radio value="disabled">停用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';
import {
  permissionApi,
  type MenuView,
  type PermissionSystem,
  type PermissionView,
} from '@/api/permission';

const menus = ref<MenuView[]>([]);
const permissions = ref<PermissionView[]>([]);
const systemFilter = ref<PermissionSystem | undefined>(undefined);
const loading = ref(false);
const submitting = ref(false);
const expanded = ref(true);
const tableKey = ref(1);

async function load(): Promise<void> {
  loading.value = true;
  try {
    menus.value = await permissionApi.menus(systemFilter.value);
  } finally {
    loading.value = false;
  }
}

function expandAll(): void {
  expanded.value = !expanded.value;
  tableKey.value += 1;
}

/** 扁平化菜单树，用于父菜单下拉 */
function flatten(list: MenuView[]): MenuView[] {
  return list.flatMap((item) => [item, ...flatten(item.children ?? [])]);
}

const dialogVisible = ref(false);
const editing = ref(false);
const form = reactive({
  code: '',
  name: '',
  path: '',
  icon: '',
  sort: 0,
  parentCode: '' as string,
  system: 'admin' as PermissionSystem,
  permCode: '',
  status: 'enabled' as 'enabled' | 'disabled',
});

const menuPermissions = computed(() =>
  permissions.value.filter((perm) => perm.level === 'menu' && perm.system === form.system),
);

const parentOptions = computed(() => {
  const all = flatten(menus.value).filter((item) => item.system === form.system);
  if (!editing.value) return all;
  // 编辑时排除自身及后代，避免成环（A5 通用保护）
  const excluded = new Set<string>();
  const collect = (code: string): void => {
    excluded.add(code);
    const node = flatten(menus.value).find((item) => item.code === code);
    for (const child of node?.children ?? []) collect(child.code);
  };
  collect(form.code);
  return all.filter((item) => !excluded.has(item.code));
});

function openCreate(parent?: MenuView): void {
  editing.value = false;
  form.code = '';
  form.name = '';
  form.path = '';
  form.icon = '';
  form.sort = 0;
  form.parentCode = parent?.code ?? '';
  form.system = parent?.system ?? (systemFilter.value ?? 'admin');
  form.permCode = '';
  form.status = 'enabled';
  dialogVisible.value = true;
}

function openEdit(row: MenuView): void {
  editing.value = true;
  form.code = row.code;
  form.name = row.name;
  form.path = row.path;
  form.icon = row.icon ?? '';
  form.sort = row.sort;
  form.parentCode = row.parentCode ?? '';
  form.system = row.system;
  form.permCode = row.permCode;
  form.status = row.status;
  dialogVisible.value = true;
}

function onSystemChange(): void {
  form.permCode = '';
  form.parentCode = '';
}

async function submit(): Promise<void> {
  if (!/^[a-z][a-z0-9_:]{1,95}$/.test(form.code)) {
    ElMessage.warning('菜单码需以小写字母开头，仅含小写字母/数字/下划线/冒号');
    return;
  }
  if (!form.name.trim() || !form.path.trim()) {
    ElMessage.warning('请填写菜单名称与路由路径');
    return;
  }
  if (!form.path.startsWith('/')) {
    ElMessage.warning('路由路径需以 / 开头');
    return;
  }
  if (!form.permCode) {
    ElMessage.warning('请选择绑定的菜单级权限点');
    return;
  }
  submitting.value = true;
  try {
    if (editing.value) {
      await permissionApi.updateMenu(form.code, {
        name: form.name,
        path: form.path,
        icon: form.icon || undefined,
        sort: form.sort,
        parentCode: form.parentCode || undefined,
        permCode: form.permCode,
        status: form.status,
      });
      ElMessage.success('菜单已更新，即时生效');
    } else {
      await permissionApi.createMenu({
        code: form.code,
        name: form.name,
        path: form.path,
        icon: form.icon || undefined,
        sort: form.sort,
        parentCode: form.parentCode || undefined,
        system: form.system,
        permCode: form.permCode,
      });
      ElMessage.success('菜单已创建');
    }
    dialogVisible.value = false;
    await load();
  } catch {
    // 统一错误提示
  } finally {
    submitting.value = false;
  }
}

async function remove(row: MenuView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `删除菜单「${row.name}」（${row.code}）？存在子菜单时将拒绝删除。`,
      '删除菜单',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  await permissionApi.deleteMenu(row.code);
  ElMessage.success('菜单已删除');
  await load();
}

onMounted(async () => {
  permissions.value = await permissionApi.permissions();
  await load();
});
</script>

<style scoped>
.page {
  display: grid;
  gap: 14px;
}

.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.page-head h2 {
  margin: 0;
  font-size: 20px;
}

.page-head p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--ink3);
}

.filters {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}

.tag {
  margin-left: 6px;
}
</style>
