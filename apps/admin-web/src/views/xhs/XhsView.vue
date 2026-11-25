<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>小红书运营</h2>
        <p>关键词挖掘 → 选题 → AI 生成笔记 → 审核发布 → 数据回填 → 渠道码归因（X1-X5）。</p>
      </div>
      <el-button @click="loadOverview">刷新概览</el-button>
    </div>

    <div class="overview">
      <div class="stat">
        <div class="stat-label">活跃关键词</div>
        <div class="stat-value">{{ overview?.keywords.active ?? 0 }}</div>
      </div>
      <div class="stat">
        <div class="stat-label">待用选题</div>
        <div class="stat-value">{{ overview?.topics.ready ?? 0 }}</div>
      </div>
      <div class="stat">
        <div class="stat-label">已发布笔记</div>
        <div class="stat-value">{{ overview?.notes.published ?? 0 }}</div>
      </div>
      <div class="stat">
        <div class="stat-label">累计曝光</div>
        <div class="stat-value">{{ overview?.notes.totals.views ?? 0 }}</div>
      </div>
      <div class="stat">
        <div class="stat-label">累计留资</div>
        <div class="stat-value">{{ overview?.notes.totals.leads ?? 0 }}</div>
      </div>
      <div class="stat">
        <div class="stat-label">矩阵账号</div>
        <div class="stat-value">{{ overview?.accounts.active ?? 0 }}</div>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="tabs" @tab-change="onTabChange">
      <!-- 关键词 -->
      <el-tab-pane label="关键词" name="keywords">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="keywordQuery.keyword" placeholder="关键词" clearable style="width: 180px" @keyup.enter="searchKeywords" />
            <el-select v-model="keywordQuery.competition" placeholder="竞争度" clearable style="width: 110px">
              <el-option label="低" value="low" />
              <el-option label="中" value="medium" />
              <el-option label="高" value="high" />
            </el-select>
            <el-select v-model="keywordQuery.status" placeholder="状态" clearable style="width: 110px">
              <el-option label="启用" value="active" />
              <el-option label="归档" value="archived" />
            </el-select>
            <el-button type="primary" @click="searchKeywords">查询</el-button>
            <el-button v-perm="'xhs:manage'" type="success" @click="openKeyword()">新增关键词</el-button>
          </div>
          <el-table v-loading="keywordLoading" :data="keywords" stripe>
            <el-table-column label="关键词" min-width="170">
              <template #default="{ row }">
                <div class="strong">{{ row.word }}</div>
                <div class="muted">{{ row.category || '未分类' }} · {{ row.intent || '未标注意图' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="搜索量" prop="searchVolume" width="90" />
            <el-table-column label="竞争度" width="90">
              <template #default="{ row }">{{ competitionText(row.competition) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="row.status === 'active' ? 'success' : 'info'">
                  {{ row.status === 'active' ? '启用' : '归档' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="备注" min-width="160">
              <template #default="{ row }">{{ row.note || '—' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="140" fixed="right">
              <template #default="{ row }">
                <el-button v-perm="'xhs:manage'" link type="primary" size="small" @click="openKeyword(row)">编辑</el-button>
                <el-button v-perm="'xhs:manage'" link type="danger" size="small" @click="removeKeyword(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="pager">
            <el-pagination v-model:current-page="keywordQuery.page" v-model:page-size="keywordQuery.pageSize" :total="keywordTotal" layout="total, prev, pager, next" @current-change="loadKeywords" />
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 选题 -->
      <el-tab-pane label="选题库" name="topics">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="topicQuery.keyword" placeholder="选题标题" clearable style="width: 200px" @keyup.enter="searchTopics" />
            <el-select v-model="topicQuery.status" placeholder="状态" clearable style="width: 110px">
              <el-option label="草稿" value="draft" />
              <el-option label="待用" value="ready" />
              <el-option label="已使用" value="used" />
            </el-select>
            <el-button type="primary" @click="searchTopics">查询</el-button>
            <el-button v-perm="'xhs:manage'" type="success" @click="openTopic()">新增选题</el-button>
          </div>
          <el-table v-loading="topicLoading" :data="topics" stripe>
            <el-table-column label="选题" min-width="230">
              <template #default="{ row }">
                <div class="strong">{{ row.title }}</div>
                <div class="muted">{{ row.angle || '未设角度' }} · {{ row.audience || '未设人群' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="痛点" min-width="170">
              <template #default="{ row }">{{ row.painPoints || '—' }}</template>
            </el-table-column>
            <el-table-column label="评分" prop="score" width="80" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="row.status === 'ready' ? 'success' : row.status === 'used' ? 'info' : 'warning'">
                  {{ topicStatusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="200" fixed="right">
              <template #default="{ row }">
                <el-button v-perm="'xhs:manage'" link type="primary" size="small" @click="openTopic(row)">编辑</el-button>
                <el-button v-perm="'xhs:manage'" link type="success" size="small" @click="openGenerate(row)">生成笔记</el-button>
                <el-button v-perm="'xhs:manage'" link type="warning" size="small" @click="markUsed(row)">标记已用</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="pager">
            <el-pagination v-model:current-page="topicQuery.page" v-model:page-size="topicQuery.pageSize" :total="topicTotal" layout="total, prev, pager, next" @current-change="loadTopics" />
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 笔记 -->
      <el-tab-pane label="笔记" name="notes">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="noteQuery.keyword" placeholder="标题关键词" clearable style="width: 180px" @keyup.enter="searchNotes" />
            <el-select v-model="noteQuery.status" placeholder="状态" clearable style="width: 130px">
              <el-option v-for="item in NOTE_STATUS" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-button type="primary" @click="searchNotes">查询</el-button>
            <el-button v-perm="'xhs:manage'" type="success" @click="openNote()">新建笔记</el-button>
          </div>
          <el-table v-loading="noteLoading" :data="notes" stripe>
            <el-table-column label="笔记" min-width="240">
              <template #default="{ row }">
                <div class="strong">{{ row.title }}</div>
                <div class="muted mono">{{ row.channelCode ? `渠道 ${row.channelCode}` : '未生成渠道码' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="noteTone(row.status)">{{ noteStatusText(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="曝光/赞藏" width="110">
              <template #default="{ row }">{{ row.views }} / {{ row.likes + row.collects }}</template>
            </el-table-column>
            <el-table-column label="留资" width="100">
              <template #default="{ row }">{{ row.leads }} · DM {{ row.dms }}</template>
            </el-table-column>
            <el-table-column label="风控" width="120">
              <template #default="{ row }">
                <el-tag v-if="(row.riskHits ?? []).length" size="small" type="danger" effect="plain">{{ (row.riskHits ?? []).length }} 项命中</el-tag>
                <span v-else class="muted">—</span>
              </template>
            </el-table-column>
            <el-table-column label="发布时间" width="155">
              <template #default="{ row }">{{ formatTime(row.publishedAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="250" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="viewNote(row)">详情</el-button>
                <template v-if="row.status === 'draft' || row.status === 'ai_draft' || row.status === 'rejected'">
                  <el-button v-perm="'xhs:manage'" link type="primary" size="small" @click="openNote(row)">编辑</el-button>
                  <el-button v-perm="'xhs:manage'" link type="success" size="small" @click="submitNote(row)">提交审核</el-button>
                </template>
                <template v-if="row.status === 'pending_review'">
                  <el-button v-perm="'xhs:manage'" link type="success" size="small" @click="reviewNote(row, 'approve')">通过</el-button>
                  <el-button v-perm="'xhs:manage'" link type="danger" size="small" @click="reviewNote(row, 'reject')">驳回</el-button>
                </template>
                <template v-if="row.status === 'approved'">
                  <el-button v-perm="'xhs:manage'" link type="success" size="small" @click="openPublish(row)">发布</el-button>
                </template>
                <template v-if="row.status === 'published' || row.status === 'platform_rejected'">
                  <el-button v-perm="'xhs:manage'" link type="warning" size="small" @click="openMetrics(row)">回填数据</el-button>
                </template>
              </template>
            </el-table-column>
          </el-table>
          <div class="pager">
            <el-pagination v-model:current-page="noteQuery.page" v-model:page-size="noteQuery.pageSize" :total="noteTotal" layout="total, prev, pager, next" @current-change="loadNotes" />
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 账号矩阵 -->
      <el-tab-pane label="账号矩阵" name="accounts">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="accountQuery.keyword" placeholder="昵称" clearable style="width: 180px" @keyup.enter="searchAccounts" />
            <el-select v-model="accountQuery.status" placeholder="状态" clearable style="width: 110px">
              <el-option label="正常" value="active" />
              <el-option label="暂停" value="paused" />
              <el-option label="封禁" value="banned" />
            </el-select>
            <el-button type="primary" @click="searchAccounts">查询</el-button>
            <el-button v-perm="'xhs:manage'" type="success" @click="openAccount()">新增账号</el-button>
          </div>
          <el-table v-loading="accountLoading" :data="accounts" stripe>
            <el-table-column label="账号" min-width="180">
              <template #default="{ row }">
                <div class="strong">{{ row.nickname }}</div>
                <div class="muted">{{ row.persona || '未设人设' }} · {{ row.category || '未分类' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="粉丝" prop="followerCount" width="90" />
            <el-table-column label="笔记" prop="noteCount" width="80" />
            <el-table-column label="健康分" width="90">
              <template #default="{ row }">{{ row.healthScore }}</template>
            </el-table-column>
            <el-table-column label="日限额" width="80">
              <template #default="{ row }">{{ row.dailyLimit }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="row.status === 'active' ? 'success' : row.status === 'banned' ? 'danger' : 'info'">
                  {{ accountStatusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="最近发布" width="155">
              <template #default="{ row }">{{ formatTime(row.lastPublishAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button v-perm="'xhs:manage'" link type="primary" size="small" @click="openAccount(row)">编辑</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="pager">
            <el-pagination v-model:current-page="accountQuery.page" v-model:page-size="accountQuery.pageSize" :total="accountTotal" layout="total, prev, pager, next" @current-change="loadAccounts" />
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 话术库 -->
      <el-tab-pane label="话术库" name="scripts">
        <el-card shadow="never">
          <div class="filters">
            <el-input v-model="scriptQuery.keyword" placeholder="标题关键词" clearable style="width: 180px" @keyup.enter="searchScripts" />
            <el-select v-model="scriptQuery.scene" placeholder="场景" clearable style="width: 120px">
              <el-option v-for="item in SCRIPT_SCENES" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
            <el-button type="primary" @click="searchScripts">查询</el-button>
            <el-button v-perm="'xhs:manage'" type="success" @click="openScript()">新增话术</el-button>
          </div>
          <el-table v-loading="scriptLoading" :data="scripts" stripe>
            <el-table-column label="话术" min-width="260">
              <template #default="{ row }">
                <div class="strong">{{ row.title }}</div>
                <div class="muted content-preview">{{ row.content }}</div>
              </template>
            </el-table-column>
            <el-table-column label="场景" width="100">
              <template #default="{ row }">{{ sceneText(row.scene) }}</template>
            </el-table-column>
            <el-table-column label="使用次数" prop="useCount" width="90" />
            <el-table-column label="转化率" width="100">
              <template #default="{ row }">{{ percent(row.conversionRate) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="row.status === 'active' ? 'success' : 'info'">
                  {{ row.status === 'active' ? '启用' : '归档' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="140" fixed="right">
              <template #default="{ row }">
                <el-button v-perm="'xhs:manage'" link type="primary" size="small" @click="openScript(row)">编辑</el-button>
                <el-button v-perm="'xhs:manage'" link type="danger" size="small" @click="removeScript(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="pager">
            <el-pagination v-model:current-page="scriptQuery.page" v-model:page-size="scriptQuery.pageSize" :total="scriptTotal" layout="total, prev, pager, next" @current-change="loadScripts" />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 关键词弹窗 -->
    <el-dialog v-model="keywordVisible" :title="editingKeyword ? '编辑关键词' : '新增关键词'" width="440px">
      <el-form label-width="80px">
        <el-form-item label="关键词" required><el-input v-model="keywordForm.word" maxlength="64" /></el-form-item>
        <el-form-item label="分类"><el-input v-model="keywordForm.category" maxlength="32" placeholder="如：焦虑 / 亲密关系" /></el-form-item>
        <el-form-item label="搜索量"><el-input-number v-model="keywordForm.searchVolume" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="竞争度">
          <el-select v-model="keywordForm.competition" style="width: 100%">
            <el-option label="低" value="low" /><el-option label="中" value="medium" /><el-option label="高" value="high" />
          </el-select>
        </el-form-item>
        <el-form-item label="搜索意图">
          <el-select v-model="keywordForm.intent" clearable style="width: 100%">
            <el-option label="信息型" value="informational" /><el-option label="交易型" value="commercial" /><el-option label="情绪型" value="emotional" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="editingKeyword" label="状态">
          <el-radio-group v-model="keywordForm.status"><el-radio value="active">启用</el-radio><el-radio value="archived">归档</el-radio></el-radio-group>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="keywordForm.note" type="textarea" :rows="2" maxlength="200" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="keywordVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveKeyword">保存</el-button>
      </template>
    </el-dialog>

    <!-- 选题弹窗 -->
    <el-dialog v-model="topicVisible" :title="editingTopic ? '编辑选题' : '新增选题'" width="480px">
      <el-form label-width="80px">
        <el-form-item label="标题" required><el-input v-model="topicForm.title" maxlength="128" /></el-form-item>
        <el-form-item label="关键词 ID"><el-input v-model="topicForm.keywordIds" placeholder="多个用英文逗号分隔" /></el-form-item>
        <el-form-item label="切入角度"><el-input v-model="topicForm.angle" maxlength="64" /></el-form-item>
        <el-form-item label="目标人群"><el-input v-model="topicForm.audience" maxlength="64" /></el-form-item>
        <el-form-item label="核心痛点"><el-input v-model="topicForm.painPoints" type="textarea" :rows="2" maxlength="200" /></el-form-item>
        <el-form-item label="评分"><el-input-number v-model="topicForm.score" :min="0" :max="100" style="width: 100%" /></el-form-item>
        <el-form-item v-if="editingTopic" label="状态">
          <el-select v-model="topicForm.status" style="width: 100%">
            <el-option label="草稿" value="draft" /><el-option label="待用" value="ready" /><el-option label="已使用" value="used" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="topicVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveTopic">保存</el-button>
      </template>
    </el-dialog>

    <!-- AI 生成笔记 -->
    <el-dialog v-model="generateVisible" title="AI 生成笔记" width="420px">
      <el-form label-width="90px">
        <el-form-item label="选题"><span class="strong">{{ generatingTopic?.title }}</span></el-form-item>
        <el-form-item label="发布账号">
          <el-select v-model="generateForm.accountId" clearable placeholder="选填" style="width: 100%">
            <el-option v-for="item in accounts" :key="item.accountId" :label="item.nickname" :value="item.accountId" />
          </el-select>
        </el-form-item>
        <el-form-item label="语气风格">
          <el-select v-model="generateForm.tone" clearable style="width: 100%">
            <el-option label="共情陪伴" value="empathic" /><el-option label="专业科普" value="expert" /><el-option label="故事化" value="story" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="generateVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="doGenerate">生成</el-button>
      </template>
    </el-dialog>

    <!-- 笔记编辑弹窗 -->
    <el-dialog v-model="noteVisible" :title="editingNote ? '编辑笔记' : '新建笔记'" width="560px">
      <el-form label-width="80px">
        <el-form-item label="标题" required><el-input v-model="noteForm.title" maxlength="128" show-word-limit /></el-form-item>
        <el-form-item label="正文"><el-input v-model="noteForm.body" type="textarea" :rows="8" maxlength="2000" show-word-limit /></el-form-item>
        <el-form-item label="选题 ID"><el-input v-model="noteForm.topicId" placeholder="选填" /></el-form-item>
        <el-form-item label="发布账号">
          <el-select v-model="noteForm.accountId" clearable placeholder="选填" style="width: 100%">
            <el-option v-for="item in accounts" :key="item.accountId" :label="item.nickname" :value="item.accountId" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键词 ID"><el-input v-model="noteForm.keywordIds" placeholder="多个用英文逗号分隔" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="noteVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveNote">保存</el-button>
      </template>
    </el-dialog>

    <!-- 发布弹窗 -->
    <el-dialog v-model="publishVisible" title="发布笔记" width="440px">
      <el-form label-width="90px">
        <el-form-item label="落地类型">
          <el-select v-model="publishForm.landingType" style="width: 100%">
            <el-option label="量表测评" value="assessment" /><el-option label="通用落地页" value="landing" /><el-option label="咨询服务" value="service" />
          </el-select>
        </el-form-item>
        <el-form-item label="落地对象"><el-input v-model="publishForm.landingRef" placeholder="量表/服务 ID（选填）" /></el-form-item>
        <el-alert type="info" :closable="false" show-icon title="发布后自动生成渠道短码，用于回填留资与订单归因" />
      </el-form>
      <template #footer>
        <el-button @click="publishVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="doPublish">确认发布</el-button>
      </template>
    </el-dialog>

    <!-- 数据回填弹窗 -->
    <el-dialog v-model="metricsVisible" title="回填笔记数据" width="480px">
      <el-form label-width="90px">
        <el-form-item label="曝光量"><el-input-number v-model="metricsForm.views" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="点赞"><el-input-number v-model="metricsForm.likes" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="评论"><el-input-number v-model="metricsForm.comments" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="收藏"><el-input-number v-model="metricsForm.collects" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="私信数"><el-input-number v-model="metricsForm.dms" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="留资数"><el-input-number v-model="metricsForm.leads" :min="0" style="width: 100%" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="metricsVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveMetrics">保存</el-button>
      </template>
    </el-dialog>

    <!-- 账号弹窗 -->
    <el-dialog v-model="accountVisible" :title="editingAccount ? '编辑账号' : '新增账号'" width="460px">
      <el-form label-width="90px">
        <el-form-item label="昵称" required><el-input v-model="accountForm.nickname" maxlength="64" /></el-form-item>
        <el-form-item label="小红书号"><el-input v-model="accountForm.xhsUserId" maxlength="64" /></el-form-item>
        <el-form-item label="人设"><el-input v-model="accountForm.persona" maxlength="64" placeholder="如：温和的咨询师姐姐" /></el-form-item>
        <el-form-item label="垂类"><el-input v-model="accountForm.category" maxlength="32" /></el-form-item>
        <el-form-item label="日限额"><el-input-number v-model="accountForm.dailyLimit" :min="1" :max="50" style="width: 100%" /></el-form-item>
        <el-form-item v-if="editingAccount" label="状态">
          <el-select v-model="accountForm.status" style="width: 100%">
            <el-option label="正常" value="active" /><el-option label="暂停" value="paused" /><el-option label="封禁" value="banned" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="accountVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveAccount">保存</el-button>
      </template>
    </el-dialog>

    <!-- 话术弹窗 -->
    <el-dialog v-model="scriptVisible" :title="editingScript ? '编辑话术' : '新增话术'" width="520px">
      <el-form label-width="80px">
        <el-form-item label="场景" required>
          <el-select v-model="scriptForm.scene" style="width: 100%">
            <el-option v-for="item in SCRIPT_SCENES" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题" required><el-input v-model="scriptForm.title" maxlength="128" /></el-form-item>
        <el-form-item label="话术内容" required><el-input v-model="scriptForm.content" type="textarea" :rows="6" maxlength="1000" show-word-limit /></el-form-item>
        <el-form-item label="标签"><el-input v-model="scriptForm.tags" placeholder="多个用英文逗号分隔" /></el-form-item>
        <el-form-item v-if="editingScript" label="状态">
          <el-radio-group v-model="scriptForm.status"><el-radio value="active">启用</el-radio><el-radio value="archived">归档</el-radio></el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="scriptVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveScript">保存</el-button>
      </template>
    </el-dialog>

    <!-- 笔记详情 -->
    <el-drawer v-model="detailVisible" title="笔记详情" size="520px">
      <template v-if="currentNote">
        <h3 class="detail-title">{{ currentNote.title }}</h3>
        <div class="detail-meta">
          <el-tag size="small" effect="plain" :type="noteTone(currentNote.status)">{{ noteStatusText(currentNote.status) }}</el-tag>
          <span v-if="currentNote.channelCode" class="mono muted">渠道 {{ currentNote.channelCode }}</span>
        </div>
        <el-alert v-if="(currentNote.riskHits ?? []).length" type="error" :closable="false" show-icon class="risk-alert" :title="`合规风控命中：${(currentNote.riskHits ?? []).join('、')}`" />
        <div class="detail-body">{{ currentNote.body || '（无正文）' }}</div>
        <el-descriptions :column="2" border size="small" class="detail-desc">
          <el-descriptions-item label="曝光">{{ currentNote.views }}</el-descriptions-item>
          <el-descriptions-item label="点赞">{{ currentNote.likes }}</el-descriptions-item>
          <el-descriptions-item label="评论">{{ currentNote.comments }}</el-descriptions-item>
          <el-descriptions-item label="收藏">{{ currentNote.collects }}</el-descriptions-item>
          <el-descriptions-item label="私信">{{ currentNote.dms }}</el-descriptions-item>
          <el-descriptions-item label="留资">{{ currentNote.leads }}</el-descriptions-item>
          <el-descriptions-item label="审核备注" :span="2">{{ currentNote.reviewRemark || '—' }}</el-descriptions-item>
        </el-descriptions>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { onMounted, reactive, ref } from 'vue';
import {
  xhsAdminApi,
  type XhsAccount,
  type XhsKeyword,
  type XhsNote,
  type XhsOverview,
  type XhsScript,
  type XhsTopic,
} from '@/api/business';
import { formatTime } from '@/utils/format';

const NOTE_STATUS = [
  { value: 'draft', label: '草稿' },
  { value: 'ai_draft', label: 'AI 草稿' },
  { value: 'pending_review', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
  { value: 'published', label: '已发布' },
  { value: 'platform_rejected', label: '平台限流' },
];

const SCRIPT_SCENES = [
  { value: 'greeting', label: '开场破冰' },
  { value: 'quote', label: '报价说明' },
  { value: 'objection', label: '异议处理' },
  { value: 'close', label: '促单收口' },
];

const activeTab = ref('keywords');
const saving = ref(false);
const overview = ref<XhsOverview | null>(null);

const keywordLoading = ref(false);
const keywords = ref<XhsKeyword[]>([]);
const keywordTotal = ref(0);
const keywordQuery = reactive({ keyword: '', competition: '', status: '', page: 1, pageSize: 20 });
const keywordVisible = ref(false);
const editingKeyword = ref<XhsKeyword | null>(null);
const keywordForm = reactive({ word: '', category: '', searchVolume: 0, competition: 'medium', intent: '', status: 'active', note: '' });

const topicLoading = ref(false);
const topics = ref<XhsTopic[]>([]);
const topicTotal = ref(0);
const topicQuery = reactive({ keyword: '', status: '', page: 1, pageSize: 20 });
const topicVisible = ref(false);
const editingTopic = ref<XhsTopic | null>(null);
const topicForm = reactive({ title: '', keywordIds: '', angle: '', audience: '', painPoints: '', score: 60, status: 'draft' });

const generateVisible = ref(false);
const generatingTopic = ref<XhsTopic | null>(null);
const generateForm = reactive({ accountId: '', tone: '' });

const noteLoading = ref(false);
const notes = ref<XhsNote[]>([]);
const noteTotal = ref(0);
const noteQuery = reactive({ keyword: '', status: '', page: 1, pageSize: 20 });
const noteVisible = ref(false);
const editingNote = ref<XhsNote | null>(null);
const noteForm = reactive({ title: '', body: '', topicId: '', accountId: '', keywordIds: '' });
const detailVisible = ref(false);
const currentNote = ref<XhsNote | null>(null);

const publishVisible = ref(false);
const publishingNote = ref<XhsNote | null>(null);
const publishForm = reactive({ landingType: 'landing', landingRef: '' });

const metricsVisible = ref(false);
const metricsNote = ref<XhsNote | null>(null);
const metricsForm = reactive({ views: 0, likes: 0, comments: 0, collects: 0, dms: 0, leads: 0 });

const accountLoading = ref(false);
const accounts = ref<XhsAccount[]>([]);
const accountTotal = ref(0);
const accountQuery = reactive({ keyword: '', status: '', page: 1, pageSize: 20 });
const accountVisible = ref(false);
const editingAccount = ref<XhsAccount | null>(null);
const accountForm = reactive({ nickname: '', xhsUserId: '', persona: '', category: '', dailyLimit: 3, status: 'active' });

const scriptLoading = ref(false);
const scripts = ref<XhsScript[]>([]);
const scriptTotal = ref(0);
const scriptQuery = reactive({ keyword: '', scene: '', page: 1, pageSize: 20 });
const scriptVisible = ref(false);
const editingScript = ref<XhsScript | null>(null);
const scriptForm = reactive({ scene: 'greeting', title: '', content: '', tags: '', status: 'active' });

const competitionText = (value: string) => ({ low: '低', medium: '中', high: '高' })[value] ?? value;
const topicStatusText = (status: string) => ({ draft: '草稿', ready: '待用', used: '已使用' })[status] ?? status;
const noteStatusText = (status: string) => NOTE_STATUS.find((item) => item.value === status)?.label ?? status;
const noteTone = (status: string) => {
  if (status === 'published' || status === 'approved') return 'success';
  if (status === 'pending_review') return 'warning';
  if (status === 'rejected' || status === 'platform_rejected') return 'danger';
  return 'info';
};
const accountStatusText = (status: string) => ({ active: '正常', paused: '暂停', banned: '封禁' })[status] ?? status;
const sceneText = (scene: string) => SCRIPT_SCENES.find((item) => item.value === scene)?.label ?? scene;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const splitIds = (value: string): string[] | undefined => {
  const list = value.split(',').map((item) => item.trim()).filter(Boolean);
  return list.length ? list : undefined;
};

async function loadOverview(): Promise<void> {
  try {
    overview.value = await xhsAdminApi.overview();
  } catch {
    // ignore
  }
}

async function loadKeywords(): Promise<void> {
  keywordLoading.value = true;
  try {
    const result = await xhsAdminApi.keywords({ ...keywordQuery });
    keywords.value = result.items;
    keywordTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    keywordLoading.value = false;
  }
}

function searchKeywords(): void {
  keywordQuery.page = 1;
  void loadKeywords();
}

function openKeyword(row?: XhsKeyword): void {
  editingKeyword.value = row ?? null;
  keywordForm.word = row?.word ?? '';
  keywordForm.category = row?.category ?? '';
  keywordForm.searchVolume = row?.searchVolume ?? 0;
  keywordForm.competition = row?.competition ?? 'medium';
  keywordForm.intent = row?.intent ?? '';
  keywordForm.status = row?.status ?? 'active';
  keywordForm.note = row?.note ?? '';
  keywordVisible.value = true;
}

async function saveKeyword(): Promise<void> {
  if (!keywordForm.word.trim()) {
    ElMessage.warning('请填写关键词');
    return;
  }
  saving.value = true;
  try {
    const payload = {
      word: keywordForm.word.trim(),
      category: keywordForm.category || undefined,
      searchVolume: keywordForm.searchVolume,
      competition: keywordForm.competition,
      intent: keywordForm.intent || undefined,
      note: keywordForm.note || undefined,
      ...(editingKeyword.value ? { status: keywordForm.status } : {}),
    };
    if (editingKeyword.value) {
      await xhsAdminApi.updateKeyword(editingKeyword.value.keywordId, payload);
    } else {
      await xhsAdminApi.createKeyword(payload);
    }
    ElMessage.success('已保存');
    keywordVisible.value = false;
    await loadKeywords();
    await loadOverview();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function removeKeyword(row: XhsKeyword): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除关键词「${row.word}」？`, '删除关键词', { type: 'warning' });
    await xhsAdminApi.deleteKeyword(row.keywordId);
    ElMessage.success('已删除');
    await loadKeywords();
  } catch {
    // cancel or request error
  }
}

async function loadTopics(): Promise<void> {
  topicLoading.value = true;
  try {
    const result = await xhsAdminApi.topics({ ...topicQuery });
    topics.value = result.items;
    topicTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    topicLoading.value = false;
  }
}

function searchTopics(): void {
  topicQuery.page = 1;
  void loadTopics();
}

function openTopic(row?: XhsTopic): void {
  editingTopic.value = row ?? null;
  topicForm.title = row?.title ?? '';
  topicForm.keywordIds = (row?.keywordIds ?? []).join(',');
  topicForm.angle = row?.angle ?? '';
  topicForm.audience = row?.audience ?? '';
  topicForm.painPoints = row?.painPoints ?? '';
  topicForm.score = row?.score ?? 60;
  topicForm.status = row?.status ?? 'draft';
  topicVisible.value = true;
}

async function saveTopic(): Promise<void> {
  if (!topicForm.title.trim()) {
    ElMessage.warning('请填写选题标题');
    return;
  }
  saving.value = true;
  try {
    const payload = {
      title: topicForm.title.trim(),
      keywordIds: splitIds(topicForm.keywordIds),
      angle: topicForm.angle || undefined,
      audience: topicForm.audience || undefined,
      painPoints: topicForm.painPoints || undefined,
      score: topicForm.score,
      ...(editingTopic.value ? { status: topicForm.status } : {}),
    };
    if (editingTopic.value) {
      await xhsAdminApi.updateTopic(editingTopic.value.topicId, payload);
    } else {
      await xhsAdminApi.createTopic(payload);
    }
    ElMessage.success('已保存');
    topicVisible.value = false;
    await loadTopics();
    await loadOverview();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

function openGenerate(row: XhsTopic): void {
  generatingTopic.value = row;
  generateForm.accountId = '';
  generateForm.tone = '';
  generateVisible.value = true;
}

async function doGenerate(): Promise<void> {
  if (!generatingTopic.value) return;
  saving.value = true;
  try {
    const note = await xhsAdminApi.generateNote(generatingTopic.value.topicId, {
      accountId: generateForm.accountId || undefined,
      tone: generateForm.tone || undefined,
    });
    ElMessage.success(`已生成笔记「${note.title}」`);
    generateVisible.value = false;
    activeTab.value = 'notes';
    await loadNotes();
    await loadTopics();
    await loadOverview();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function markUsed(row: XhsTopic): Promise<void> {
  try {
    await xhsAdminApi.updateTopic(row.topicId, { status: 'used' });
    ElMessage.success('已标记为已使用');
    await loadTopics();
    await loadOverview();
  } catch {
    // ignore
  }
}

async function loadNotes(): Promise<void> {
  noteLoading.value = true;
  try {
    const result = await xhsAdminApi.notes({ ...noteQuery });
    notes.value = result.items;
    noteTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    noteLoading.value = false;
  }
}

function searchNotes(): void {
  noteQuery.page = 1;
  void loadNotes();
}

function openNote(row?: XhsNote): void {
  editingNote.value = row ?? null;
  noteForm.title = row?.title ?? '';
  noteForm.body = row?.body ?? '';
  noteForm.topicId = row?.topicId ?? '';
  noteForm.accountId = row?.accountId ?? '';
  noteForm.keywordIds = (row?.keywordIds ?? []).join(',');
  noteVisible.value = true;
}

async function saveNote(): Promise<void> {
  if (!noteForm.title.trim()) {
    ElMessage.warning('请填写笔记标题');
    return;
  }
  saving.value = true;
  try {
    const payload = {
      title: noteForm.title.trim(),
      body: noteForm.body || undefined,
      topicId: noteForm.topicId || undefined,
      accountId: noteForm.accountId || undefined,
      keywordIds: splitIds(noteForm.keywordIds),
    };
    if (editingNote.value) {
      await xhsAdminApi.updateNote(editingNote.value.noteId, payload);
    } else {
      await xhsAdminApi.createNote(payload);
    }
    ElMessage.success('已保存');
    noteVisible.value = false;
    await loadNotes();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

function viewNote(row: XhsNote): void {
  currentNote.value = row;
  detailVisible.value = true;
}

async function submitNote(row: XhsNote): Promise<void> {
  try {
    await xhsAdminApi.submitNote(row.noteId);
    ElMessage.success('已提交审核');
    await loadNotes();
  } catch {
    // ignore
  }
}

async function reviewNote(row: XhsNote, action: 'approve' | 'reject'): Promise<void> {
  try {
    const { value } = await ElMessageBox.prompt(
      action === 'approve' ? '确认笔记合规，审核通过？通过后可发布。' : '请填写驳回原因',
      action === 'approve' ? '审核通过' : '驳回笔记',
      {
        inputType: 'textarea',
        inputValidator: action === 'reject' ? (input) => (input && input.trim() ? true : '驳回原因不能为空') : undefined,
      },
    );
    await xhsAdminApi.reviewNote(row.noteId, { action, remark: value || undefined });
    ElMessage.success(action === 'approve' ? '已通过' : '已驳回');
    await loadNotes();
    await loadOverview();
  } catch {
    // cancel or request error
  }
}

function openPublish(row: XhsNote): void {
  publishingNote.value = row;
  publishForm.landingType = 'landing';
  publishForm.landingRef = '';
  publishVisible.value = true;
}

async function doPublish(): Promise<void> {
  if (!publishingNote.value) return;
  saving.value = true;
  try {
    await xhsAdminApi.publishNote(publishingNote.value.noteId, {
      landingType: publishForm.landingType,
      landingRef: publishForm.landingRef || undefined,
    });
    ElMessage.success('已发布并生成渠道码');
    publishVisible.value = false;
    await loadNotes();
    await loadOverview();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

function openMetrics(row: XhsNote): void {
  metricsNote.value = row;
  metricsForm.views = row.views;
  metricsForm.likes = row.likes;
  metricsForm.comments = row.comments;
  metricsForm.collects = row.collects;
  metricsForm.dms = row.dms;
  metricsForm.leads = row.leads;
  metricsVisible.value = true;
}

async function saveMetrics(): Promise<void> {
  if (!metricsNote.value) return;
  saving.value = true;
  try {
    await xhsAdminApi.saveMetrics(metricsNote.value.noteId, { ...metricsForm });
    ElMessage.success('数据已回填');
    metricsVisible.value = false;
    await loadNotes();
    await loadOverview();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function loadAccounts(): Promise<void> {
  accountLoading.value = true;
  try {
    const result = await xhsAdminApi.accounts({ ...accountQuery });
    accounts.value = result.items;
    accountTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    accountLoading.value = false;
  }
}

function searchAccounts(): void {
  accountQuery.page = 1;
  void loadAccounts();
}

function openAccount(row?: XhsAccount): void {
  editingAccount.value = row ?? null;
  accountForm.nickname = row?.nickname ?? '';
  accountForm.xhsUserId = row?.xhsUserId ?? '';
  accountForm.persona = row?.persona ?? '';
  accountForm.category = row?.category ?? '';
  accountForm.dailyLimit = row?.dailyLimit ?? 3;
  accountForm.status = row?.status ?? 'active';
  accountVisible.value = true;
}

async function saveAccount(): Promise<void> {
  if (!accountForm.nickname.trim()) {
    ElMessage.warning('请填写账号昵称');
    return;
  }
  saving.value = true;
  try {
    const payload = {
      nickname: accountForm.nickname.trim(),
      xhsUserId: accountForm.xhsUserId || undefined,
      persona: accountForm.persona || undefined,
      category: accountForm.category || undefined,
      dailyLimit: accountForm.dailyLimit,
      ...(editingAccount.value ? { status: accountForm.status } : {}),
    };
    if (editingAccount.value) {
      await xhsAdminApi.updateAccount(editingAccount.value.accountId, payload);
    } else {
      await xhsAdminApi.createAccount(payload);
    }
    ElMessage.success('已保存');
    accountVisible.value = false;
    await loadAccounts();
    await loadOverview();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function loadScripts(): Promise<void> {
  scriptLoading.value = true;
  try {
    const result = await xhsAdminApi.scripts({ ...scriptQuery });
    scripts.value = result.items;
    scriptTotal.value = result.total;
  } catch {
    // ignore
  } finally {
    scriptLoading.value = false;
  }
}

function searchScripts(): void {
  scriptQuery.page = 1;
  void loadScripts();
}

function openScript(row?: XhsScript): void {
  editingScript.value = row ?? null;
  scriptForm.scene = row?.scene ?? 'greeting';
  scriptForm.title = row?.title ?? '';
  scriptForm.content = row?.content ?? '';
  scriptForm.tags = (row?.tags ?? []).join(',');
  scriptForm.status = row?.status ?? 'active';
  scriptVisible.value = true;
}

async function saveScript(): Promise<void> {
  if (!scriptForm.title.trim() || !scriptForm.content.trim()) {
    ElMessage.warning('请填写标题与话术内容');
    return;
  }
  saving.value = true;
  try {
    const payload = {
      scene: scriptForm.scene,
      title: scriptForm.title.trim(),
      content: scriptForm.content.trim(),
      tags: splitIds(scriptForm.tags),
      ...(editingScript.value ? { status: scriptForm.status } : {}),
    };
    if (editingScript.value) {
      await xhsAdminApi.updateScript(editingScript.value.scriptId, payload);
    } else {
      await xhsAdminApi.createScript(payload);
    }
    ElMessage.success('已保存');
    scriptVisible.value = false;
    await loadScripts();
    await loadOverview();
  } catch {
    // ignore
  } finally {
    saving.value = false;
  }
}

async function removeScript(row: XhsScript): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认删除话术「${row.title}」？`, '删除话术', { type: 'warning' });
    await xhsAdminApi.deleteScript(row.scriptId);
    ElMessage.success('已删除');
    await loadScripts();
  } catch {
    // cancel or request error
  }
}

function onTabChange(name: string): void {
  if (name === 'accounts') void loadAccounts();
  if (name === 'scripts') void loadScripts();
  if (name === 'notes') void loadNotes();
  if (name === 'topics') void loadTopics();
}

onMounted(() => {
  void loadOverview();
  void loadKeywords();
  void loadAccounts();
});
</script>

<style scoped>
.page {
  max-width: 1320px;
  margin: 0 auto;
}

.page-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 14px;
}

.page-head h2 {
  margin: 0 0 6px;
  font-size: 20px;
}

.page-head p {
  margin: 0;
  font-size: 12px;
  color: var(--ink2);
}

.overview {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10px;
  margin-bottom: 6px;
}

.stat {
  background: var(--card);
  border-radius: var(--radius-s);
  padding: 12px 14px;
  box-shadow: var(--shadow-s);
}

.stat-label {
  font-size: 12px;
  color: var(--ink2);
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  margin-top: 2px;
}

.tabs {
  margin-top: 10px;
}

.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.pager {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}

.strong {
  font-weight: 600;
}

.muted {
  font-size: 11px;
  color: var(--ink3);
}

.mono {
  font-variant-numeric: tabular-nums;
}

.content-preview {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.detail-title {
  margin: 0 0 10px;
  font-size: 18px;
}

.detail-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.risk-alert {
  margin-bottom: 12px;
}

.detail-body {
  white-space: pre-wrap;
  line-height: 1.8;
  background: var(--brand-tint);
  border-radius: var(--radius-s);
  padding: 14px;
}

.detail-desc {
  margin-top: 14px;
}
</style>
