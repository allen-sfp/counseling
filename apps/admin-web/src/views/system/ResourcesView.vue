<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>接口资源</h2>
        <p>每个后台接口必须登记并绑定操作级权限点；sensitive 资源仅平台管理员可访问（A5）。</p>
      </div>
      <el-button
        v-perm="'system:resource:manage'"
        type="primary"
        :icon="Plus"
        @click="openCreate"
      >
        登记接口
      </el-button>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-input
          v-model="keyword"
          placeholder="按资源码 / 路径过滤"
          clearable
          style="width: 260px"
        />
        <el-select v-model="riskFilter" placeholder="风险级别" clearable style="width: 140px">
          <el-option label="普通" value="normal" />
          <el-option label="敏感" value="sensitive" />
        </el-select>
        <el-button @click="load">刷新</el-button>
        <span class="total">共 {{ filtered.length }} 条资源</span>
      </div>

      <el-table v-loading="loading" :data="filtered" stripe>
        <el-table-column label="资源码" min-width="170">
          <template #default="{ row }">
            <span class="mono">{{ row.code }}</span>
            <el-tag v-if="row.builtIn" size="small" effect="plain" type="info" class="tag">
              预置
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="方法" width="90">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="methodType(row.method)">
              {{ row.method }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="接口路径" min-width="240">
          <template #default="{ row }"><span class="mono">{{ row.path }}</span></template>
        </el-table-column>
        <el-table-column label="绑定权限点" min-width="180">
          <template #default="{ row }"><span class="mono">{{ row.permCode }}</span></template>
        </el-table-column>
        <el-table-column label="风险级别" width="110">
          <template #default="{ row }">
            <el-tag
              size="small"
              effect="plain"
              :type="row.riskLevel === 'sensitive' ? 'danger' : 'success'"
            >
              {{ row.riskLevel === 'sensitive' ? '敏感' : '普通' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.status === 'enabled' ? 'success' : 'danger'">
              {{ row.status === 'enabled' ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="说明" prop="description" min-width="180">
          <template #default="{ row }">{{ row.description || '--' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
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
      :title="editing ? `编辑接口资源：${form.code}` : '登记接口资源'"
      width="560px"
    >
      <el-form :model="form" label-width="104px">
        <el-form-item label="资源码" required>
          <el-input
            v-model="form.code"
            :disabled="editing"
            maxlength="96"
            placeholder="如 order:detail"
          />
        </el-form-item>
        <el-form-item label="HTTP 方法" required>
          <el-select v-model="form.method" style="width: 160px">
            <el-option v-for="method in methods" :key="method" :label="method" :value="method" />
          </el-select>
        </el-form-item>
        <el-form-item label="接口路径" required>
          <el-input
            v-model="form.path"
            maxlength="160"
            placeholder="带 /api 前缀，支持 :param，如 /api/o/roles"
          />
        </el-form-item>
        <el-form-item label="绑定权限点" required>
          <el-select
            v-model="form.permCode"
            filterable
            placeholder="仅操作级权限点（A5-02）"
            style="width: 100%"
          >
            <el-option
              v-for="perm in actionPermissions"
              :key="perm.code"
              :label="`${perm.name}（${perm.code}）`"
              :value="perm.code"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="风险级别">
          <el-radio-group v-model="form.riskLevel">
            <el-radio value="normal">普通</el-radio>
            <el-radio value="sensitive">敏感（仅平台管理员）</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="editing" label="状态">
          <el-radio-group v-model="form.status">
            <el-radio value="enabled">启用</el-radio>
            <el-radio value="disabled">停用</el-radio>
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
import { computed, onMounted, reactive, ref } from 'vue';
import {
  permissionApi,
  type PermissionView,
  type ResourceView,
} from '@/api/permission';

const methods: ResourceView['method'][] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const resources = ref<ResourceView[]>([]);
const permissions = ref<PermissionView[]>([]);
const keyword = ref('');
const riskFilter = ref<'normal' | 'sensitive' | undefined>(undefined);
const loading = ref(false);
const submitting = ref(false);

const filtered = computed(() => {
  const word = keyword.value.trim();
  return resources.value.filter((item) => {
    if (riskFilter.value && item.riskLevel !== riskFilter.value) return false;
    if (!word) return true;
    return item.code.includes(word) || item.path.includes(word);
  });
});

const actionPermissions = computed(() =>
  permissions.value.filter((perm) => perm.level === 'action'),
);

async function load(): Promise<void> {
  loading.value = true;
  try {
    resources.value = await permissionApi.resources();
  } finally {
    loading.value = false;
  }
}

function methodType(method: ResourceView['method']): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
  switch (method) {
    case 'GET':
      return 'success';
    case 'POST':
      return 'primary';
    case 'PUT':
    case 'PATCH':
      return 'warning';
    default:
      return 'danger';
  }
}

const dialogVisible = ref(false);
const editing = ref(false);
const form = reactive({
  code: '',
  method: 'GET' as ResourceView['method'],
  path: '',
  permCode: '',
  riskLevel: 'normal' as 'normal' | 'sensitive',
  description: '',
  status: 'enabled' as 'enabled' | 'disabled',
});

function openCreate(): void {
  editing.value = false;
  form.code = '';
  form.method = 'GET';
  form.path = '';
  form.permCode = '';
  form.riskLevel = 'normal';
  form.description = '';
  form.status = 'enabled';
  dialogVisible.value = true;
}

function openEdit(row: ResourceView): void {
  editing.value = true;
  form.code = row.code;
  form.method = row.method;
  form.path = row.path;
  form.permCode = row.permCode;
  form.riskLevel = row.riskLevel;
  form.description = row.description ?? '';
  form.status = row.status;
  dialogVisible.value = true;
}

async function submit(): Promise<void> {
  if (!/^[a-z][a-z0-9_:]{1,95}$/.test(form.code)) {
    ElMessage.warning('资源码需以小写字母开头，仅含小写字母/数字/下划线/冒号');
    return;
  }
  if (!form.path.trim().startsWith('/api/')) {
    ElMessage.warning('接口路径需以 /api/ 开头');
    return;
  }
  if (!form.permCode) {
    ElMessage.warning('请选择绑定的操作级权限点');
    return;
  }
  submitting.value = true;
  try {
    if (editing.value) {
      await permissionApi.updateResource(form.code, {
        method: form.method,
        path: form.path,
        permCode: form.permCode,
        riskLevel: form.riskLevel,
        description: form.description,
        status: form.status,
      });
      ElMessage.success('接口资源已更新，即时生效');
    } else {
      await permissionApi.createResource({
        code: form.code,
        method: form.method,
        path: form.path,
        permCode: form.permCode,
        riskLevel: form.riskLevel,
        description: form.description || undefined,
      });
      ElMessage.success('接口资源已登记');
    }
    dialogVisible.value = false;
    await load();
  } catch {
    // 统一错误提示
  } finally {
    submitting.value = false;
  }
}

async function remove(row: ResourceView): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `删除接口资源「${row.code}」（${row.method} ${row.path}）？删除后该接口将被权限网关拒绝。`,
      '删除接口资源',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  await permissionApi.deleteResource(row.code);
  ElMessage.success('接口资源已删除');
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
</style>
