<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>角色管理</h2>
        <p>预置角色不可删除，授权不得超出操作者自身权限，数据范围须与系统匹配（A2）。</p>
      </div>
      <el-button v-perm="'system:role:manage'" type="primary" :icon="Plus" @click="openCreate">
        新建角色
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
      </div>

      <el-table v-loading="loading" :data="roles" stripe>
        <el-table-column label="角色码" prop="code" min-width="150">
          <template #default="{ row }">
            <span class="mono">{{ row.code }}</span>
            <el-tag v-if="row.builtIn" size="small" effect="plain" type="info" class="tag">
              预置
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="角色名称" prop="name" min-width="130" />
        <el-table-column label="系统" width="110">
          <template #default="{ row }">{{ row.system === 'admin' ? '运营系统' : '咨询师系统' }}</template>
        </el-table-column>
        <el-table-column label="数据范围" width="110">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.dataScope === 'all' ? 'warning' : 'success'">
              {{ row.dataScope === 'all' ? '全部数据' : '本租户' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="权限点" prop="permissionCount" width="90" />
        <el-table-column label="账号数" prop="userCount" width="90" />
        <el-table-column label="说明" prop="description" min-width="200">
          <template #default="{ row }">{{ row.description || '--' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openPerms(row)">权限</el-button>
            <el-button link type="primary" size="small" @click="openEdit(row)">编辑</el-button>
            <el-button
              v-if="!row.builtIn"
              link
              type="danger"
              size="small"
              @click="removeRole(row)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editing ? `编辑角色：${form.code}` : '新建角色'"
      width="640px"
      top="6vh"
    >
      <el-form :model="form" label-width="92px">
        <el-form-item label="角色码" required>
          <el-input
            v-model="form.code"
            :disabled="editing"
            maxlength="64"
            placeholder="小写字母/数字/下划线，如 auditor"
          />
        </el-form-item>
        <el-form-item label="角色名称" required>
          <el-input v-model="form.name" maxlength="64" />
        </el-form-item>
        <el-form-item label="所属系统" required>
          <el-radio-group v-model="form.system" :disabled="editing" @change="onSystemChange">
            <el-radio value="admin">运营系统</el-radio>
            <el-radio value="counselor">咨询师系统</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="数据范围" required>
          <el-radio-group v-model="form.dataScope" :disabled="editing && form.builtIn">
            <el-radio value="all">全部数据（平台角色）</el-radio>
            <el-radio value="tenant">本租户（咨询师角色）</el-radio>
          </el-radio-group>
          <div class="hint">运营系统只能选全部数据，咨询师系统只能选本租户（A2-06）</div>
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.description" maxlength="255" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="权限点">
          <PermissionTree v-model="form.permissions" :permissions="permissions" :system="form.system" />
          <div class="hint">授予的权限不得超出当前操作者自身权限（A2-03）</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer
      v-model="permVisible"
      :title="`权限配置：${permTarget?.name ?? ''}（${permTarget?.code ?? ''}）`"
      size="520px"
    >
      <PermissionTree
        v-model="permSelection"
        :permissions="permissions"
        :system="permTarget?.system"
      />
      <div class="drawer-foot">
        <el-button @click="permVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="savePerms">保存权限</el-button>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import PermissionTree from '@/components/PermissionTree.vue';
import {
  permissionApi,
  type DataScope,
  type PermissionSystem,
  type PermissionView,
  type RoleDetailView,
  type RoleView,
} from '@/api/permission';

const roles = ref<RoleView[]>([]);
const permissions = ref<PermissionView[]>([]);
const systemFilter = ref<PermissionSystem | undefined>(undefined);
const loading = ref(false);
const submitting = ref(false);

async function load(): Promise<void> {
  loading.value = true;
  try {
    roles.value = await permissionApi.roles(systemFilter.value);
  } finally {
    loading.value = false;
  }
}

const dialogVisible = ref(false);
const editing = ref(false);
const form = reactive({
  code: '',
  name: '',
  system: 'admin' as PermissionSystem,
  dataScope: 'all' as DataScope,
  description: '',
  builtIn: false,
  permissions: [] as string[],
});

function openCreate(): void {
  editing.value = false;
  form.code = '';
  form.name = '';
  form.system = 'admin';
  form.dataScope = 'all';
  form.description = '';
  form.builtIn = false;
  form.permissions = [];
  dialogVisible.value = true;
}

async function openEdit(row: RoleView): Promise<void> {
  const detail = await permissionApi.roleDetail(row.code);
  editing.value = true;
  form.code = detail.code;
  form.name = detail.name;
  form.system = detail.system;
  form.dataScope = detail.dataScope;
  form.description = detail.description ?? '';
  form.builtIn = detail.builtIn;
  form.permissions = [...detail.permissions];
  dialogVisible.value = true;
}

function onSystemChange(): void {
  form.dataScope = form.system === 'admin' ? 'all' : 'tenant';
  form.permissions = [];
}

async function submit(): Promise<void> {
  if (!editing.value && !/^[a-z][a-z0-9_]{1,63}$/.test(form.code)) {
    ElMessage.warning('角色码需以小写字母开头，仅含小写字母/数字/下划线');
    return;
  }
  if (!form.name.trim()) {
    ElMessage.warning('请填写角色名称');
    return;
  }
  submitting.value = true;
  try {
    if (editing.value) {
      await permissionApi.updateRole(form.code, {
        name: form.name,
        dataScope: form.dataScope,
        description: form.description,
      });
      await permissionApi.setRolePermissions(form.code, form.permissions);
      ElMessage.success('角色已更新，权限即时生效');
    } else {
      await permissionApi.createRole({
        code: form.code,
        name: form.name,
        system: form.system,
        dataScope: form.dataScope,
        description: form.description || undefined,
        permissions: form.permissions,
      });
      ElMessage.success('角色已创建');
    }
    dialogVisible.value = false;
    await load();
  } catch {
    // 统一错误提示
  } finally {
    submitting.value = false;
  }
}

const permVisible = ref(false);
const permTarget = ref<RoleDetailView | null>(null);
const permSelection = ref<string[]>([]);

async function openPerms(row: RoleView): Promise<void> {
  permTarget.value = await permissionApi.roleDetail(row.code);
  permSelection.value = [...permTarget.value.permissions];
  permVisible.value = true;
}

async function savePerms(): Promise<void> {
  if (!permTarget.value) return;
  submitting.value = true;
  try {
    await permissionApi.setRolePermissions(permTarget.value.code, permSelection.value);
    ElMessage.success('权限已保存，即时生效');
    permVisible.value = false;
    await load();
  } catch {
    // 统一错误提示
  } finally {
    submitting.value = false;
  }
}

async function removeRole(row: RoleView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `删除角色「${row.name}」后将同时移除其权限配置，确认？`,
      '删除角色',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  await permissionApi.deleteRole(row.code);
  ElMessage.success('角色已删除');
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

.hint {
  font-size: 11px;
  color: var(--ink3);
  line-height: 1.6;
}

.drawer-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
}
</style>
