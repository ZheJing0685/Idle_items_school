<template>
  <section class="content-card operations" v-loading="busy">
    <header><h2>平台设置</h2></header>
    <p class="config-note">
      首页优先展示最近上线的横幅公告。没有公告时展示下方标题。
    </p>
    <el-button v-if="failed" @click="load">加载失败，重新读取</el-button>
    <el-form v-else label-position="top" @submit.prevent="submit">
      <el-form-item label="站点名称" required
        ><el-input v-model.trim="form.name" maxlength="24"
      /></el-form-item>
      <el-form-item label="首页横幅"
        ><el-switch v-model="form.enabled" active-text="在首页显示" />
        <el-input
          v-if="form.enabled"
          v-model.trim="form.banner"
          placeholder="横幅标题"
          maxlength="32"
        />
        <div v-if="form.enabled" class="banner-preview">
          <small>校园公告</small>{{ banners[0]?.title || form.banner }}
        </div>
      </el-form-item>
      <el-form-item label="交易规则说明" required
        ><el-input
          v-model.trim="form.rules"
          type="textarea"
          :rows="5"
          maxlength="500"
          show-word-limit
      /></el-form-item>
      <p class="config-note">
        商品标题或描述命中以下词语时标记为人工审核，平台内置违禁词仍直接拦截。
      </p>
      <el-form-item label="敏感词配置"
        ><el-select
          v-model="form.words"
          multiple
          filterable
          allow-create
          default-first-option
          placeholder="输入词语后按回车添加"
          ><el-option
            v-for="word in form.words"
            :key="word"
            :value="word"
            :label="word" /></el-select
      ></el-form-item>
      <el-button :disabled="!changed" @click="reset">放弃修改</el-button
      ><el-button
        type="primary"
        native-type="submit"
        :disabled="
          !changed ||
          !form.name ||
          !form.rules ||
          (form.enabled && !form.banner)
        "
        >保存设置</el-button
      >
    </el-form>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessageBox } from 'element-plus';
import { useConfigRecord } from '../composables/useConfigRecord';
import { banners, defaults as siteDefaults } from '@/campus';
const defaults = { ...siteDefaults, words: [] as string[] };
type Settings = typeof defaults;
function valid(value: unknown): value is Settings {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<Settings>;
  return (
    typeof row.name === 'string' &&
    typeof row.enabled === 'boolean' &&
    typeof row.banner === 'string' &&
    typeof row.rules === 'string' &&
    Array.isArray(row.words) &&
    row.words.every((word) => typeof word === 'string')
  );
}
const { data, failed, busy, load, save } = useConfigRecord(
  'campus.settings',
  defaults,
  valid
);
const form = ref(structuredClone(defaults));
const changed = computed(
  () => JSON.stringify(form.value) !== JSON.stringify(data.value)
);
watch(data, (value) => (form.value = structuredClone(value)));
async function reset() {
  if (
    await ElMessageBox.confirm('恢复到上次保存的设置？', '放弃修改').catch(
      () => false
    )
  )
    form.value = structuredClone(data.value);
}
async function submit() {
  if (
    !changed.value ||
    !form.value.name ||
    !form.value.rules ||
    (form.value.enabled && !form.value.banner)
  )
    return;
  if (
    await ElMessageBox.confirm(
      '确认保存站点名称、横幅、交易规则和敏感词？',
      '保存设置'
    ).catch(() => false)
  )
    await save({
      ...form.value,
      words: [
        ...new Set(form.value.words.map((word) => word.trim()).filter(Boolean)),
      ],
    });
}
</script>
<style scoped>
.el-form {
  max-width: 760px;
}
.el-form-item {
  margin-block: 24px;
}
.banner-preview {
  width: 100%;
  padding: 24px 46% 24px 18px;
  margin-top: 12px;
  background: #dcf5ed url('/campus.png') right bottom/46% auto no-repeat;
  border-radius: 12px;
  color: #192f2c;
  font-size: 18px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.banner-preview small {
  display: block;
  color: #075b50;
  font-size: 12px;
}
@media (min-width: 1200px) {
  .el-form {
    max-width: 940px;
  }
  .el-form-item {
    display: grid;
    grid-template-columns: 190px minmax(0, 1fr);
    border-bottom: 1px solid var(--border-subtle);
    padding-bottom: 22px;
  }
  .el-form-item :deep(.el-form-item__label) {
    font-weight: 600;
  }
  .el-form :deep(.el-form-item__content) {
    min-width: 0;
  }
  .el-form > .el-button:first-of-type {
    margin-left: 190px;
  }
}
</style>
