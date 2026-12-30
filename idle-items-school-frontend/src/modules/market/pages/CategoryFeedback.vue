<template>
  <div class="feedback-page">
    <header class="feedback-header">
      <button
        type="button"
        class="feedback-back"
        aria-label="返回"
        @click="goBack"
      >
        <ChevronLeft :size="22" />
      </button>
      <h1>意见反馈</h1>
      <router-link to="/user/feedback"
        >我的反馈 <ChevronRight :size="16"
      /></router-link>
    </header>

    <div class="feedback-layout">
      <form class="feedback-form" @submit.prevent="handleSubmit">
        <fieldset :disabled="submitting">
          <legend>反馈类型</legend>
          <div class="topic-grid">
            <label
              v-for="option in feedbackTopics"
              :key="option.value"
              class="choice topic"
              :class="{ selected: topic === option.value }"
            >
              <input
                v-model="topic"
                type="radio"
                name="topic"
                :value="option.value"
              />
              <component
                :is="guidance[option.value].icon"
                :size="21"
                aria-hidden="true"
              />
              {{ option.label }}
            </label>
            <NavigationIndicator
              selector=".topic.selected"
              variant="background"
            />
          </div>
        </fieldset>

        <Transition name="category-details">
          <div v-if="isCategory" class="category-section">
            <div class="category-clip">
              <div class="category-fields">
                <fieldset :disabled="submitting">
                  <legend>分类问题</legend>
                  <div class="issue-group">
                    <label
                      v-for="option in categoryIssues"
                      :key="option.value"
                      class="choice issue"
                      :class="{ selected: issue === option.value }"
                    >
                      <input
                        v-model="issue"
                        type="radio"
                        name="categoryIssue"
                        :value="option.value"
                      />
                      {{ option.label }}
                    </label>
                    <NavigationIndicator
                      selector=".issue.selected"
                      variant="background"
                    />
                  </div>
                </fieldset>
                <div class="category-picker">
                  <label for="feedback-category">关联分类（可选）</label>
                  <button
                    v-if="categories.error"
                    type="button"
                    class="retry-categories"
                    @click="categories.fetchAll(true)"
                  >
                    分类加载失败，点击重试
                  </button>
                  <el-select
                    v-else
                    id="feedback-category"
                    v-model="categoryId"
                    :loading="categories.loading"
                    :disabled="submitting"
                    placeholder="选择相关分类"
                    filterable
                    clearable
                  >
                    <el-option
                      v-for="option in categoryOptions"
                      :key="option.id"
                      :label="option.label"
                      :value="option.id"
                    />
                  </el-select>
                </div>
              </div>
            </div>
          </div>
        </Transition>

        <div class="description-field">
          <label for="feedback-description">详细描述</label>
          <div class="editor" :class="{ invalid: descriptionError }">
            <textarea
              id="feedback-description"
              ref="descriptionInput"
              v-model="description"
              :placeholder="placeholder"
              :disabled="submitting"
              maxlength="500"
              rows="5"
              aria-required="true"
              :aria-invalid="!!descriptionError"
              :aria-describedby="
                descriptionError ? 'description-error' : undefined
              "
              @input="descriptionError = ''"
              @paste="pasteScreenshot"
            ></textarea>
            <div v-if="screenshots.length" class="screenshot-list">
              <div
                v-for="(image, index) in screenshots"
                :key="image.url"
                class="screenshot"
              >
                <el-image
                  :src="image.url"
                  :alt="'截图 ' + (index + 1)"
                  fit="cover"
                  :preview-src-list="previewUrls"
                  :initial-index="index"
                  preview-teleported
                />
                <button
                  type="button"
                  :disabled="submitting"
                  :aria-label="'移除截图 ' + (index + 1)"
                  @click="removeScreenshot(index)"
                >
                  <X :size="14" />
                </button>
              </div>
            </div>
            <div class="editor-tools">
              <input
                ref="filePicker"
                type="file"
                accept="image/png,image/jpeg"
                multiple
                hidden
                @change="selectScreenshots"
              />
              <button
                type="button"
                class="add-screenshot"
                title="支持粘贴或选择 PNG、JPG 截图，每张不超过 5 MB"
                :disabled="submitting || screenshots.length >= maxImages"
                @click="filePicker?.click()"
              >
                <ImagePlus :size="18" aria-hidden="true" />添加截图
              </button>
              <span class="image-limit"
                >{{ screenshots.length }} / {{ maxImages }}</span
              >
              <span class="description-count"
                >{{ description.length }} / 500</span
              >
            </div>
          </div>
          <p
            v-if="descriptionError"
            id="description-error"
            class="field-error"
            role="alert"
          >
            {{ descriptionError }}
          </p>
        </div>
        <el-button
          class="submit-btn"
          type="primary"
          native-type="submit"
          :loading="submitting"
        >
          提交反馈
        </el-button>
      </form>

      <aside class="feedback-help">
        <h2>{{ guidance[topic].heading }}</h2>
        <p>{{ guidance[topic].hint }}</p>
        <img :src="campusArt" alt="" />
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  Bug,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  LayoutGrid,
  Lightbulb,
  MessageSquareMore,
  ShoppingBag,
  UserRound,
  X,
} from 'lucide-vue-next';
import api from '@/api';
import NavigationIndicator from '@/components/common/NavigationIndicator.vue';
import { useCategoryStore } from '@/store/category';
import {
  categoryIssues,
  feedbackTopics,
  type CategoryIssue,
  type FeedbackTopic,
} from '@/modules/feedback/feedbackTypes';

const router = useRouter();
const categories = useCategoryStore();
const campusArt = import.meta.env.BASE_URL + 'campus.png';
const guidance = {
  BUG: {
    icon: Bug,
    heading: '遇到功能异常？',
    hint: '告诉我们在哪个页面、做了什么操作。附上出错时的截图，方便我们排查。',
    placeholder: '例如，发布闲置时选择了图片，但预览一直在加载。',
  },
  SUGGESTION: {
    icon: Lightbulb,
    heading: '希望增加什么功能？',
    hint: '说说你想在什么场景下使用它，以及它能帮你解决什么问题。',
    placeholder: '例如，希望能按校区筛选闲置，方便就近自提。',
  },
  TRADE: {
    icon: ShoppingBag,
    heading: '交易遇到问题？',
    hint: '写下物品名称、订单号和遇到问题的环节。涉及退款时，可在订单详情中申请。',
    placeholder: '请描述相关物品、订单和遇到的问题。',
  },
  ACCOUNT: {
    icon: UserRound,
    heading: '账号使用有困难？',
    hint: '写下遇到问题的步骤和提示信息。请隐去密码、验证码和证件号码。',
    placeholder: '例如，校园认证通过后，个人中心仍显示未认证。',
  },
  CATEGORY: {
    icon: LayoutGrid,
    heading: '分类哪里需要改进？',
    hint: '可以关联现有分类，说明遇到的问题。建议新增分类时，请写下物品名称和建议的分类名。',
  },
  OTHER: {
    icon: MessageSquareMore,
    heading: '还有什么想说的？',
    hint: '提交后可以在“我的反馈”中查看处理进度和管理员的回复。',
    placeholder: '请写下你遇到的问题或想分享的建议。',
  },
};
const issuePrompts = {
  MISSING: '想发布什么物品？希望增加哪个分类？',
  INVALID: '请说明哪个分类无法使用，以及遇到了什么问题。',
  CATEGORY: '请描述现有分类的问题和你建议的调整方式。',
};
const topic = ref<FeedbackTopic>('BUG');
const issue = ref<CategoryIssue>('MISSING');
const categoryId = ref<number | null>(null);
const description = ref('');
const descriptionError = ref('');
const descriptionInput = ref<HTMLTextAreaElement>();
const submitting = ref(false);
const isCategory = computed(() => topic.value === 'CATEGORY');
const placeholder = computed(() =>
  topic.value === 'CATEGORY'
    ? issuePrompts[issue.value]
    : guidance[topic.value].placeholder
);
const categoryOptions = computed(() =>
  categories.flatCategories.map((category) => ({
    id: category.id,
    label: categories
      .getCategoryPath(category.id)
      .map((entry) => entry.name)
      .join(' / '),
  }))
);

watch(isCategory, (selected) => {
  categoryId.value = null;
  issue.value = 'MISSING';
  if (selected) void categories.fetchAll();
});

function goBack() {
  if (window.history.state?.back) router.back();
  else void router.replace('/items');
}

const maxImages = 3;
const filePicker = ref<HTMLInputElement>();
const screenshots = ref<Array<{ file: File; url: string }>>([]);
const previewUrls = computed(() => screenshots.value.map((image) => image.url));

function addScreenshots(files: FileList) {
  if (submitting.value) return;
  if (screenshots.value.length + files.length > maxImages) {
    ElMessage.warning('最多可添加 3 张截图');
    return;
  }
  const selected = Array.from(files);
  if (
    selected.some((file) => !['image/png', 'image/jpeg'].includes(file.type))
  ) {
    ElMessage.warning('请选择 PNG 或 JPG 图片');
    return;
  }
  if (selected.some((file) => !file.size || file.size > 5 * 1024 * 1024)) {
    ElMessage.warning('请选择大小不超过 5 MB 的有效图片');
    return;
  }
  for (const file of selected)
    screenshots.value.push({ file, url: URL.createObjectURL(file) });
}

function selectScreenshots(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files) addScreenshots(input.files);
  input.value = '';
}

function pasteScreenshot(event: ClipboardEvent) {
  const files = event.clipboardData?.files;
  if (!files?.length) return;
  event.preventDefault();
  addScreenshots(files);
}

function removeScreenshot(index: number) {
  const [removed] = screenshots.value.splice(index, 1);
  URL.revokeObjectURL(removed.url);
}

function clearScreenshots() {
  for (const image of screenshots.value) URL.revokeObjectURL(image.url);
  screenshots.value = [];
}

onBeforeUnmount(clearScreenshots);

async function handleSubmit() {
  if (submitting.value) return;
  const text = description.value.trim();
  if (text.length < 5) {
    descriptionError.value = text ? '请至少填写 5 个字符' : '请填写详细描述';
    descriptionInput.value?.focus();
    return;
  }

  submitting.value = true;
  try {
    const response = await api.category.submitFeedback(
      {
        feedbackType: isCategory.value ? issue.value : topic.value,
        categoryId: isCategory.value ? (categoryId.value ?? null) : null,
        description: text,
      },
      screenshots.value.map((image) => image.file)
    );
    if (response.code !== 200) {
      ElMessage.error(response.message || '提交失败，请稍后重试');
      return;
    }
    ElMessage.success('反馈提交成功');
    topic.value = 'BUG';
    description.value = '';
    clearScreenshots();
  } catch {
    // 请求拦截器已经提示错误，保留内容供重新提交。
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped src="../styles/feedback.css"></style>
