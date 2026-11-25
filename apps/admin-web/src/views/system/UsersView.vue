<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>后台账号</h2>
        <p>开通、停用与角色分配即时生效，全部操作留痕（A1）。</p>
      </div>
      <el-button v-perm="'system:user:manage'" type="primary" :icon="Plus" @click="openCreate">
        开通账号
      </el-button>
    </div>

    <el-card shadow="never">
      <div class="filters">
        <el-input
          v-model="query.keyword"
          placeholder="手机号 / 昵称 / 用户 ID"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <el-select v-model="query.status" placeholder="账号状态" clearable style="width: 130px">
          <el-option label="启用" value="active" />
          <el-option label="停用" value="disabled" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reload">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="items" stripe>
        <el-table-column label="昵称" prop="nickname" min-width="120">
          <template #default="{ row }">{{ row.nickname || '--' }}</template>
        </el-table-column>
        <el-table-column label="手机号" prop="phoneMasked" width="130" />
        <el-table-column label="身份" width="96">
          <template #default="{ row }">
            <el-tag
              size="small"
              effect="plain"
              :type="row.identityType === 'admin' ? 'warning' : 'success'"
            >
              {{ row.identityType === 'admin' ? '管理员' : '运营' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="角色" min-width="180">
          <template #default="{ row }">
            <el-tag
              v-for="role in row.roles"
              :key="role"
              size="small"
              effect="plain"
              class="role-tag"
            >
              {{ roleName(role) }}
            </el-tag>
            <span v-if="row.roles.length === 0" class="muted">未分配</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.status === 'active' ? 'success' : 'danger'">
              {{ row.status === 'active' ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最后登录" width="160">
          <template #default="{ row }">{{ formatTime(row.lastLoginAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openRoles(row)">角色</el-button>
            <el-button
              v-if="row.userId !== auth.user?.userId"
              link
              size="small"
              :type="row.status === 'active' ? 'danger' : 'success'"
              @click="toggleStatus(row)"
            >
              {{ row.status === 'active' ? '停用' : '启用' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          layout="total, prev, pager, next"
          @current-change="load"
        />
      </div>
    </el-card>

    <el-dialog v-model="createVisible" title="开通后台账号" width="460px">
      <el-form :model="createForm" label-width="88px">
        <el-form-item label="手机号" required>
          <el-input v-model="createForm.phone" maxlength="11" placeholder="11 位手机号" />
        </el-form-item>
        <el-form-item label="昵称">
          <el-input v-model="createForm.nickname" maxlength="64" placeholder="选填" />
        </el-form-item>
        <el-form-item label="身份" required>
          <el-radio-group v-model="createForm.identityType">
            <el-radio value="operator">运营</el-radio>
            <el-radio value="admin">管理员</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="初始角色">
          <el-select
            v-model="createForm.roles"
            multiple
            collapse-tags
            placeholder="默认按身份授予预置角色"
            style="width: 100%"
          >
            <el-option
              v-for="role in adminRoles"
              :key="role.code"
              :label="`${role.name}（${role.code}）`"
              :value="role.code"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitCreate">开通</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="rolesVisible"
      :title="`调整角色：${roleTarget?.nickname ?? roleTarget?.phoneMasked ?? ''}`"
      width="460px"
    >
      <el-form label-width="88px">
        <el-form-item label="角色">
          <el-select
            v-model="roleSelection"
            multiple
            collapse-tags
            placeholder="全量替换，留空表示不分配角色"
            style="width: 100%"
          >
            <el-option
              v-for="role in adminRoles"
              :key="role.code"
              :label="`${role.name}（${role.code}）`"
              :value="role.code"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rolesVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitRoles">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Plus } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import { permissionApi, type AdminUserView, type RoleView } from '@/api/permission';
import { useAuthStore } from '@/stores/auth';
import { formatTime } from '@/utils/format';

const auth = useAuthStore();

const items = ref<AdminUserView[]>([]);
const adminRoles = ref<RoleView[]>([]);
const total = ref(0);
const loading = ref(false);
const submitting = ref(false);

const query = reactive({
  page: 1,
  pageSize: 20,
  keyword: '',
  status: undefined as 'active' | 'disabled' | undefined,
});

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await permissionApi.adminUsers({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      status: query.status,
    });
    items.value = result.items;
    total.value = result.total;
  } finally {
    loading.value = false;
  }
}

function reload(): void {
  void load();
}

function search(): void {
  query.page = 1;
  void load();
}

function roleName(code: string): string {
  return adminRoles.value.find((role) => role.code === code)?.name ?? code;
}

const createVisible = ref(false);
const createForm = reactive({
  phone: '',
  nickname: '',
  identityType: 'operator' as 'admin' | 'operator',
  roles: [] as string[],
});

function openCreate(): void {
  createForm.phone = '';
  createForm.nickname = '';
  createForm.identityType = 'operator';
  createForm.roles = [];
  createVisible.value = true;
}

async function submitCreate(): Promise<void> {
  if (!/^1\d{10}$/.test(createForm.phone)) {
    ElMessage.warning('请输入正确的 11 位手机号');
    return;
  }
  submitting.value = true;
  try {
    await permissionApi.createAdminUser({
      phone: createForm.phone,
      nickname: createForm.nickname || undefined,
      identityType: createForm.identityType,
      roles: createForm.roles.length > 0 ? createForm.roles : undefined,
    });
    ElMessage.success('账号已开通');
    createVisible.value = false;
    await load();
  } catch {
    // 错误提示由 request 层统一处理
  } finally {
    submitting.value = false;
  }
}

const rolesVisible = ref(false);
const roleTarget = ref<AdminUserView | null>(null);
const roleSelection = ref<string[]>([]);

function openRoles(row: AdminUserView): void {
  roleTarget.value = row;
  roleSelection.value = [...row.roles];
  rolesVisible.value = true;
}

async function submitRoles(): Promise<void> {
  if (!roleTarget.value) return;
  submitting.value = true;
  try {
    await permissionApi.updateAdminUserRoles(roleTarget.value.userId, roleSelection.value);
    ElMessage.success('角色已更新，权限即时生效');
    rolesVisible.value = false;
    await load();
  } catch {
    // 错误提示由 request 层统一处理
  } finally {
    submitting.value = false;
  }
}

async function toggleStatus(row: AdminUserView): Promise<void> {
  const next = row.status === 'active' ? 'disabled' : 'active';
  try {
    await ElMessageBox.confirm(
      next === 'disabled'
        ? `停用后「${row.nickname ?? row.phoneMasked}」将立即失去后台访问权限，确认？`
        : `确认启用「${row.nickname ?? row.phoneMasked}」？`,
      '账号状态',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    );
  } catch {
    return;
  }
  await permissionApi.updateAdminUserStatus(row.userId, next);
  ElMessage.success(next === 'disabled' ? '已停用，令牌即时失效' : '已启用');
  await load();
}

onMounted(async () => {
  adminRoles.value = await permissionApi.roles('admin');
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
  flex-wrap: wrap;
}

.role-tag {
  margin-right: 4px;
}

.muted {
  color: var(--ink3);
  font-size: 12px;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>
