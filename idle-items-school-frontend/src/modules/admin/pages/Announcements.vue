<template>
  <section class="content-card operations" v-loading="busy">
    <header>
      <h2>公告管理</h2>
      <el-button :disabled="failed" type="primary" @click="edit()"
        >新增公告</el-button
      >
    </header>
    <p class="config-note">
      首页展示最近上线或更新的横幅公告，站内通知显示在消息通知页。
    </p>
    <el-button v-if="failed" @click="load">读取失败，重新加载</el-button>
    <template v-else>
      <div class="notice-filters">
        <el-input
          v-model.trim="search"
          clearable
          placeholder="搜索公告标题"
        /><el-select v-model="status" aria-label="公告状态"
          ><el-option
            v-for="value in statuses"
            :key="value"
            :label="value"
            :value="value"
        /></el-select>
      </div>
      <article
        v-for="notice in filtered.slice((page - 1) * size, page * size)"
        :key="notice.id"
        class="notice-row"
      >
        <strong>{{ notice.title }}</strong
        ><span>{{ notice.place }}</span
        ><time>{{ new Date(notice.updated).toLocaleString() }}</time>
        <el-tag :type="notice.status === '已上线' ? 'success' : 'info'">{{
          notice.status
        }}</el-tag>
        <div>
          <el-button link type="primary" @click="edit(notice)">编辑</el-button
          ><el-button
            link
            :type="notice.status === '已上线' ? 'danger' : 'success'"
            @click="toggle(notice)"
            >{{ notice.status === '已上线' ? '下线' : '上线' }}</el-button
          >
        </div>
      </article>
      <el-empty v-if="!filtered.length && !busy" description="暂无公告" />
      <el-pagination
        v-if="filtered.length > size"
        v-model:current-page="page"
        :page-size="size"
        :total="filtered.length"
        layout="prev,pager,next"
      />
    </template>
    <el-dialog
      v-model="open"
      :title="draft.id ? '编辑公告' : '新增公告'"
      width="510px"
      :close-on-click-modal="false"
    >
      <el-form label-position="top"
        ><el-form-item label="公告标题" required
          ><el-input v-model.trim="draft.title" maxlength="60"
        /></el-form-item>
        <el-form-item label="展示位置"
          ><el-select v-model="draft.place"
            ><el-option
              v-for="place in places"
              :key="place"
              :label="place"
              :value="place" /></el-select
        ></el-form-item>
        <el-form-item label="公告内容" required
          ><el-input
            type="textarea"
            v-model.trim="draft.content"
            :rows="6"
            maxlength="500"
            show-word-limit
        /></el-form-item>
      </el-form>
      <template #footer
        ><el-button @click="open = false">取消</el-button
        ><el-button
          type="primary"
          :loading="busy"
          :disabled="!draft.title || !draft.content"
          @click="submit"
          >{{ draft.id ? '保存修改' : '保存草稿' }}</el-button
        ></template
      >
    </el-dialog>
  </section>
</template>
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { ElMessageBox } from 'element-plus';
import { useConfigRecord } from '../composables/useConfigRecord';
import { useMobileViewport } from '@/composables/useMobileViewport';
const statuses = ['全部', '草稿', '已上线', '已下线'];
const places = ['首页横幅', '站内通知'];
const empty = {
  id: '',
  title: '',
  place: places[0],
  content: '',
  status: '草稿',
  updated: 0,
};
type Notice = typeof empty;
function valid(value: unknown): value is Notice[] {
  return (
    Array.isArray(value) &&
    value.every(
      (row) =>
        row &&
        typeof row.title === 'string' &&
        typeof row.content === 'string' &&
        typeof row.id === 'string' &&
        typeof row.updated === 'number' &&
        places.includes(row.place) &&
        statuses.slice(1).includes(row.status)
    )
  );
}
const { data, busy, failed, load, save } = useConfigRecord<Notice[]>(
  'campus.announcements',
  [],
  valid
);
const search = ref('');
const status = ref('全部');
const page = ref(1);
const mobile = useMobileViewport();
const size = computed(() => (mobile.value ? 4 : 8));
watch([search, status, size], () => (page.value = 1));
const filtered = computed(() =>
  data.value.filter(
    (row) =>
      row.title.includes(search.value) &&
      (status.value === '全部' || row.status === status.value)
  )
);
const draft = ref({ ...empty });
const open = ref(false);
function edit(row = empty) {
  draft.value = { ...row };
  open.value = true;
}
async function submit() {
  if (
    draft.value.status === '已上线' &&
    !(await ElMessageBox.confirm(
      '保存后将立即更新「' + draft.value.title + '」的公开内容。',
      '编辑已上线公告',
      { confirmButtonText: '确认更新', cancelButtonText: '取消' }
    ).catch(() => false))
  )
    return;
  const next = {
    ...draft.value,
    id: draft.value.id || String(Date.now()),
    updated: Date.now(),
  };
  if (await save([next, ...data.value.filter((n) => n.id !== next.id)])) {
    open.value = false;
    page.value = 1;
    search.value = '';
    status.value = '全部';
  }
}
async function toggle(row: Notice) {
  const action = row.status === '已上线' ? '下线' : '上线';
  const ok = await ElMessageBox.confirm(
    '确认将「' + row.title + '」在' + row.place + '标为已' + action + '？',
    action + '公告',
    { confirmButtonText: '确认' + action, cancelButtonText: '取消' }
  ).catch(() => false);
  if (ok)
    await save(
      data.value.map((n) =>
        n.id === row.id
          ? { ...n, status: '已' + action, updated: Date.now() }
          : n
      )
    );
}
</script>
<style scoped>
.notice-row {
  display: grid;
  grid-template-columns: 2fr 1fr 1.5fr 88px 116px;
  gap: 12px;
  align-items: center;
  border-top: 1px solid var(--border-subtle);
  padding: 18px 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.notice-row .el-tag {
  justify-self: start;
}
.notice-filters {
  display: flex;
  gap: 12px;
  max-width: 520px;
  margin: 18px 0;
}
.notice-filters .el-select {
  max-width: 140px;
}
@media (max-width: 900px) {
  .notice-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .notice-row time {
    grid-column: 1/-1;
  }
  .notice-row .el-button {
    min-height: 44px;
  }
}
</style>
