<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>权限点</h2>
        <p>menu 级决定菜单可见性，action 级决定按钮与接口；权限码全局唯一并被引用的不可删除（A3）。</p>
      </div>
      <el-button
        v-perm="'system:permission:manage'"
        type="primary"
        :icon="Plus"
        @click="openCreate"
      >
        新建权限点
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
        <el-select
          v-model="levelFilter"
          placeholder="权限级别"
          clearable
          style="width: 150px"
          @change="load"
        >
          <el-option label="菜单级 menu" value="menu" />
          <el-option label="操作级 action" value="action" />
        </el-select>
        <el-button @click="load">刷新</el-button>
        <span class="total">共 {{ items.length }} 个权限点</span>
      </div>

      <el-table v-loading="loading" :data="items" stripe>
        <el-table-column label="权限码" min-width="200">
          <template #default="{ row }">
            <span class="mono">{{ row.code }}</span>
            <el-tag v-if="row.builtIn" size="small" effect="plain" type="info" class="tag">
              预置
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="名称" prop="name" min-width="150" />
        <el-table-column label="级别" width="110">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.level === 'menu' ? 'primary' : 'success'">
              {{ row.level === 'menu' ? '菜单级' : '操作级' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="系统" width="110">
          <template #default="{ row }">
            {{ row.system === 'admin' ? '运营系统' : '咨询师系统' }}
          </template>
        </el-table-column>
        <el-table-column label="说明" prop="description" min-width="220">
          <template #default="{ row }">{{ row.description || '--' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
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
      :title="editing ? `编辑权限点：${form.code}` : '新建权限点'"
      width="520px"
    >
      <el-form :model="form" label-width="92px">
        <el-form-item label="权限码" required>
          <el-input
            v-model="form.code"
            :disabled="editing"
            maxlength="96"
            placeholder="如 report:export"
          />
          <div class="hint">小写字母/数字/下划线/冒号，创建后不可修改</div>
        </el-form-item>
        <el-form-item label="名称" required>
          <el-input v-model="form.name" maxlength="64" />
        </el-form-item>
        <el-form-item label="级别" required>
          <el-radio-group v-model="form.level" :disabled="editing">
            <el-radio value="menu">菜单级 menu</el-radio>
            <el-radio value="action">操作级 action</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="所属系统" required>
          <el-radio-group v-model="form.system" :disabled="editing">
            <el-radio value="admin">运营系统</el-radio>
            <el-radio value="counselor">咨询师系统</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="255" />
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
import { onMounted, reactive, ref } from 'vue';
import {
  permissionApi,
  type PermissionSystem,
  type PermissionView,
} from '@/api/permission';

const items = ref<PermissionView[]>([]);
const systemFilter = ref<PermissionSystem | undefined>(undefined);
const levelFilter = ref<'menu' | 'action' | undefined>(undefined);
const loading = ref(false);
const submitting = ref(false);

async function load(): Promise<void> {
  loading.value = true;
  try {
    items.value = await permissionApi.permissions({
      system: systemFilter.value,
      level: levelFilter.value,
    });
  } finally {
    loading.value = false;
  }
}

const dialogVisible = ref(false);
const editing = ref(false);
const form = reactive({
  code: '',
  name: '',
  level: 'action' as 'menu' | 'action',
  system: 'admin' as PermissionSystem,
  description: '',
});

function openCreate(): void {
  editing.value = false;
  form.code = '';
  form.name = '';
  form.level = 'action';
  form.system = 'admin';
  form.description = '';
  dialogVisible.value = true;
}

function openEdit(row: PermissionView): void {
  editing.value = true;
  form.code = row.code;
  form.name = row.name;
  form.level = row.level;
  form.system = row.system;
  form.description = row.description ?? '';
  dialogVisible.value = true;
}

async function submit(): Promise<void> {
  if (!/^[a-z][a-z0-9_:]{1,95}$/.test(form.code)) {
    ElMessage.warning('权限码需以小写字母开头，仅含小写字母/数字/下划线/冒号');
    return;
  }
  if (!form.name.trim()) {
    ElMessage.warning('请填写权限名称');
    return;
  }
  submitting.value = true;
  try {
    if (editing.value) {
      await permissionApi.updatePermission(form.code, {
        name: form.name,
        description: form.description,
      });
      ElMessage.success('权限点已更新');
    } else {
      await permissionApi.createPermission({
        code: form.code,
        name: form.name,
        level: form.level,
        system: form.system,
        description: form.description || undefined,
      });
      ElMessage.success('权限点已创建');
    }
    dialogVisible.value = false;
    await load();
  } catch {
    // 统一错误提示
  } finally {
    submitting.value = false;
  }
}

async function remove(row: PermissionView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `删除权限点「${row.name}」（${row.code}）？被角色或菜单引用时将拒绝删除。`,
      '删除权限点',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  await permissionApi.deletePermission(row.code);
  ElMessage.success('权限点已删除');
  await load();
}

onMounted(load);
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
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.total {
  margin-left: auto;
  font-size: 12px;
  color: var(--ink3);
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
</style>
