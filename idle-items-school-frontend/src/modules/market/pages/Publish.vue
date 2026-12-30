<template>
  <div class="publish-page">
    <div class="container">
      <!-- Header -->
      <div class="publish-header">
        <button
          v-if="isMobile"
          class="back"
          type="button"
          aria-label="返回"
          @click="router.back()"
        >
          <ChevronLeft />
        </button>
        <h2>{{ isEdit ? '编辑闲置' : '发布闲置' }}</h2>
        <button
          v-if="isMobile && !isEdit"
          type="button"
          :disabled="uploading || submitting || loadingItem"
          @click="saveDraft"
        >
          存草稿
        </button>
      </div>

      <!-- Form -->
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        require-asterisk-position="right"
        class="publish-form"
        @submit.prevent
      >
        <div class="publish-form-card">
          <!-- Image Upload -->
          <el-form-item label="商品图片">
            <div class="photo-strip">
              <div
                v-for="(image, index) in form.images"
                :key="index"
                class="upload-preview"
              >
                <img :src="image" :alt="'商品图片 ' + (index + 1)" />
                <span v-if="index === 0" class="cover-tag">封面</span>
                <button
                  v-else
                  type="button"
                  class="cover-control"
                  :disabled="submitting"
                  @click="setCover(index)"
                >
                  设为封面
                </button>
                <button
                  class="remove-btn"
                  type="button"
                  :aria-label="'移除图片 ' + (index + 1)"
                  :disabled="submitting"
                  @click="removeImage(index)"
                >
                  ×
                </button>
              </div>
              <div
                v-if="form.images.length < 9"
                class="upload-zone"
                role="button"
                tabindex="0"
                :aria-disabled="uploading || submitting"
                @click="triggerUpload"
                @keydown.enter.prevent="triggerUpload"
                @keydown.space.prevent="triggerUpload"
                @dragover.prevent
                @drop.prevent="uploadImages($event.dataTransfer?.files)"
              >
                <input
                  type="file"
                  ref="fileInput"
                  accept="image/*"
                  multiple
                  @click.stop
                  @change="handleFileChange"
                  style="display: none"
                />
                <div class="upload-zone-icon">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="M21 15l-5-5L5 21" />
                  </svg>
                </div>
                <div class="upload-zone-title" aria-live="polite">
                  {{ uploading ? '正在上传图片…' : '添加图片' }}
                </div>
                <div class="upload-zone-hint">{{ form.images.length }} / 9</div>
              </div>
            </div>
            <p class="form-hint">第一张作为封面，每张不超过 5 MB。</p>
          </el-form-item>

          <!-- Title -->
          <el-form-item label="商品标题" prop="title">
            <el-input
              v-model="form.title"
              placeholder="简洁描述你的物品，如「MacBook Air M2 256G」"
              maxlength="60"
              show-word-limit
            />
            <div v-if="suggestedCategory" class="category-suggestion">
              建议分类：
              <button
                type="button"
                class="suggestion-btn"
                @click="applySuggestion(suggestedCategory)"
              >
                {{ suggestedCategory.name }}
              </button>
              <button
                type="button"
                class="suggestion-dismiss"
                aria-label="忽略建议"
                @click="suggestedCategory = null"
              >
                ×
              </button>
            </div>
          </el-form-item>

          <!-- Category & Condition -->
          <div class="form-row">
            <el-form-item label="商品分类" prop="categoryId" style="flex: 1">
              <el-cascader
                v-model="cascaderPath"
                :options="categoryStore.categoryTree"
                :disabled="!!categoryStore.error"
                :props="{
                  label: 'name',
                  value: 'id',
                  children: 'children',
                  expandTrigger: isMobile ? 'click' : 'hover',
                }"
                :placeholder="
                  categoryStore.error ? '分类暂不可用' : '选择分类 > 子分类'
                "
                style="width: 100%"
                clearable
              />
              <div
                v-if="categoryStore.error"
                class="form-hint"
                style="color: var(--el-color-danger); margin-top: 4px"
              >
                分类数据加载失败，请稍后重试
              </div>
            </el-form-item>
            <el-form-item label="成色" required style="flex: 1">
              <el-select v-model="form.condition" aria-label="成色">
                <el-option
                  v-for="option in itemConditions"
                  :key="option.value"
                  :value="option.value"
                  :label="option.label"
                />
              </el-select>
            </el-form-item>
          </div>

          <el-form-item label="交易方式" prop="deliveryMethod">
            <div class="radio-group" role="radiogroup" aria-label="交易方式">
              <button
                v-for="option in deliveryOptions"
                :key="option.value"
                type="button"
                class="radio-pill"
                :class="{ active: form.deliveryMethod === option.value }"
                role="radio"
                :aria-checked="form.deliveryMethod === option.value"
                @click="form.deliveryMethod = option.value"
              >
                <Check v-if="form.deliveryMethod === option.value" :size="16" />
                {{
                  option.value === 'PICKUP' ? '到约定地点自提' : option.label
                }}
              </button>
            </div>
          </el-form-item>

          <!-- Price -->
          <el-form-item label="出售价格" prop="price">
            <el-input
              v-model.number="form.price"
              type="number"
              min="0.01"
              max="99999999.99"
              step="0.01"
              placeholder="输入价格（元）"
            >
              <template #prefix>¥</template>
            </el-input>
            <div class="form-hint">
              建议参考原价的 30%–60%，合理定价更容易成交
            </div>
          </el-form-item>

          <!-- Description -->
          <el-form-item label="物品描述" prop="description">
            <el-input
              v-model="form.description"
              type="textarea"
              :rows="4"
              placeholder="描述物品的使用情况、购买时间、功能状态等，越详细越容易卖出哦~"
              maxlength="500"
              show-word-limit
            />
          </el-form-item>

          <div class="form-row location-contact">
            <!-- Location -->
            <el-form-item label="交易地点" prop="location">
              <el-input
                v-model="form.location"
                maxlength="200"
                placeholder="如：主校区图书馆附近、东区宿舍楼下"
              />
            </el-form-item>

            <!-- Contact -->
            <el-form-item label="联系电话" prop="phone">
              <el-input
                v-model="form.phone"
                type="tel"
                :placeholder="savedPhone || '手机号'"
                maxlength="11"
              />
            </el-form-item>
          </div>
          <details class="extra-contact">
            <summary>补充联系方式（选填）</summary>
            <div class="form-row">
              <el-form-item label="微信" prop="wechat">
                <el-input
                  v-model="form.wechat"
                  :placeholder="savedWechat || '选填'"
                  maxlength="100"
                />
              </el-form-item>
              <el-form-item label="QQ" prop="qq">
                <el-input
                  v-model="form.qq"
                  :placeholder="savedQq || '选填'"
                  maxlength="100"
                />
              </el-form-item>
            </div>
            <p class="form-hint">
              微信和 QQ 可选填一项。{{
                isEdit ? '联系方式留空时保留原值。' : ''
              }}
            </p>
          </details>

          <!-- Submit -->
          <el-form-item>
            <div class="publish-actions">
              <el-button
                type="primary"
                size="large"
                :loading="submitting"
                :disabled="uploading || loadingItem"
                @click="handleSubmit"
              >
                {{ isEdit ? '保存修改并提交审核' : '提交审核' }}
              </el-button>
              <el-button
                v-if="!isMobile || isEdit"
                size="large"
                :disabled="uploading || submitting || loadingItem"
                @click="saveDraft"
                >存为草稿</el-button
              >
            </div>
          </el-form-item>
        </div>
      </el-form>
      <aside class="preview-column">
        <div class="preview-card">
          <h3>商品预览</h3>
          <img v-if="form.images[0]" :src="form.images[0]" alt="封面预览" />
          <div v-else class="photo-empty"><ImageIcon :size="40" /></div>
          <strong>{{ form.title || '商品标题' }}</strong>
          <p>
            <b>¥{{ form.price ?? '—' }}</b>
            {{ getConditionText(form.condition) }}
          </p>
          <small>{{ form.location || '交易地点' }}</small>
        </div>
        <div class="publish-guidance">
          <strong>交易说明</strong>
          <p>{{ campus.rules }}</p>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { campus } from '@/campus';
import { useMobileViewport } from '@/composables/useMobileViewport';
import { useRoute, useRouter } from 'vue-router';
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type FormRules,
} from 'element-plus';
import api from '@/api';
import { usePublishCategory } from '../composables/usePublishCategory';
import { getItemImageUrls } from '../composables/useItemGallery';
import { Check, ChevronLeft, Image as ImageIcon } from 'lucide-vue-next';
import {
  getConditionText,
  deliveryMethods,
  getDeliveryText,
  itemConditions,
} from '../itemDisplay';

const route = useRoute();
const isMobile = useMobileViewport();
const router = useRouter();
const fileInput = ref<HTMLInputElement | null>(null);
const formRef = ref<FormInstance | null>(null);
const submitting = ref(false);
const uploading = ref(false);
const loadingItem = ref(false);
function setCover(index: number) {
  const image = form.images.splice(index, 1)[0];
  if (image) form.images.unshift(image);
}
const originalDelivery = ref('');
const savedPhone = ref('');
const savedWechat = ref('');
const savedQq = ref('');

const form = reactive({
  title: '',
  description: '',
  price: null as number | null,
  originalPrice: null as number | null,
  categoryId: null as number | null,
  condition: 'LIKE_NEW',
  deliveryMethod: '',
  location: '',
  phone: '',
  wechat: '',
  qq: '',
  images: [] as string[],
});

const { categoryStore, cascaderPath, suggestedCategory, applySuggestion } =
  usePublishCategory(form);

const deliveryOptions = computed(() => {
  const value = originalDelivery.value;
  if (!value || deliveryMethods.some((option) => option.value === value))
    return deliveryMethods;
  return [...deliveryMethods, { value, label: getDeliveryText(value) }];
});

const isEdit = computed(() => !!route.query.edit);

const rules: FormRules = {
  title: [
    { required: true, message: '请输入物品名称', trigger: 'blur' },
    {
      min: 3,
      max: 60,
      message: '物品名称长度应在 3 到 60 个字符之间',
      trigger: 'blur',
    },
  ],
  price: [
    { required: true, message: '请输入价格', trigger: 'blur' },
    {
      type: 'number',
      min: 0.01,
      max: 99999999.99,
      message: '价格需在 0.01 到 99999999.99 元之间',
      trigger: 'blur',
    },
    {
      pattern: /^\d+(\.\d{1,2})?$/,
      message: '请输入有效的价格（最多两位小数）',
      trigger: 'blur',
    },
  ],
  location: [{ max: 200, message: '交易地点最多 200 字', trigger: 'blur' }],
  categoryId: [{ required: true, message: '请选择分类', trigger: 'change' }],
  phone: [
    { required: !isEdit.value, message: '请输入联系电话', trigger: 'blur' },
    { pattern: /^1\d{10}$/, message: '请输入有效的手机号', trigger: 'blur' },
  ],
  description: [
    {
      required: true,
      whitespace: true,
      message: '请输入物品描述',
      trigger: 'blur',
    },
    {
      min: 10,
      max: 500,
      message: '物品描述长度应在 10 到 500 个字符之间',
      trigger: 'blur',
    },
  ],
};

const triggerUpload = () => {
  if (!uploading.value && !submitting.value) fileInput.value?.click();
};

const handleFileChange = async (e: Event) => {
  const target = e.target as HTMLInputElement;
  await uploadImages(target.files);
  target.value = '';
};

async function uploadImages(files?: FileList | null) {
  if (
    !files?.length ||
    uploading.value ||
    submitting.value ||
    loadingItem.value
  )
    return;
  const filesToUpload = Array.from(files).slice(0, 9 - form.images.length);
  uploading.value = true;

  for (const file of filesToUpload) {
    if (!file.type.startsWith('image/')) {
      ElMessage.warning('只能上传图片文件');
      continue;
    }
    if (file.size > 5 * 1024 * 1024) {
      ElMessage.warning('图片大小不能超过5MB');
      continue;
    }
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await api.item.uploadImage(formData);
      if (response.code === 200 && response.data?.url) {
        form.images.push(response.data.url);
      } else {
        ElMessage.warning(response.message || '图片上传失败');
      }
    } catch {
      ElMessage.warning('图片上传失败');
    }
  }
  uploading.value = false;
}

const removeImage = (index: number) => {
  form.images.splice(index, 1);
};

const handleSubmit = async () => {
  if (
    !formRef.value ||
    submitting.value ||
    uploading.value ||
    loadingItem.value
  )
    return;

  submitting.value = true;
  try {
    await formRef.value.validate();
  } catch {
    submitting.value = false;
    return;
  }

  try {
    // 从级联路径取最后一级作为 categoryId
    const categoryId =
      cascaderPath.value.length > 0
        ? cascaderPath.value[cascaderPath.value.length - 1]
        : form.categoryId;

    if (form.price == null || categoryId == null) return;
    const { phone, wechat, qq, ...listing } = form;
    if (wechat.trim() && qq.trim()) {
      ElMessage.warning('微信和 QQ 请选择一项填写');
      return;
    }
    const payload = {
      ...listing,
      price: form.price,
      originalPrice: form.originalPrice ?? undefined,
      categoryId,
      contactPhone: phone.trim() || undefined,
      contactType: wechat.trim() ? 'WECHAT' : qq.trim() ? 'QQ' : undefined,
      contactInfo: wechat.trim() || qq.trim() || undefined,
    };

    if (isEdit.value) {
      const response = await api.item.updateItem(
        route.query.edit as string,
        payload
      );
      if (response.code === 200) {
        ElMessage.success('修改成功，等待管理员审核');
        router.push('/user/items');
      }
    } else {
      const response = await api.item.createItem(payload);
      if (response.code === 200) {
        clearDraft();
        ElMessage.success('发布成功，等待管理员审核');
        router.push('/user/items');
      }
    }
  } catch (error: unknown) {
    ElMessage.error(error instanceof Error ? error.message : '操作失败');
  } finally {
    submitting.value = false;
  }
};

const DRAFT_KEY = 'publish_draft';

const saveDraft = () => {
  const draft = {
    form: { ...form },
    cascaderPath: [...cascaderPath.value],
    savedAt: Date.now(),
  };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  ElMessage.success('草稿已保存');
  router.back();
};

const restoreDraft = () => {
  const raw = localStorage.getItem(DRAFT_KEY);
  if (!raw) return;
  try {
    const draft = JSON.parse(raw);
    Object.assign(form, draft.form);
    cascaderPath.value = draft.cascaderPath;
  } catch {
    localStorage.removeItem(DRAFT_KEY);
  }
};

const clearDraft = () => {
  localStorage.removeItem(DRAFT_KEY);
};

onMounted(async () => {
  const categoriesReady = categoryStore.fetchAll();

  // 检测草稿
  if (!isEdit.value) {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      try {
        const draft = JSON.parse(raw);
        const elapsed = Date.now() - (draft.savedAt || 0);
        if (elapsed < 24 * 60 * 60 * 1000) {
          ElMessageBox.confirm('检测到未发布的草稿，是否恢复？', '恢复草稿', {
            confirmButtonText: '恢复',
            cancelButtonText: '放弃',
            type: 'info',
          })
            .then(() => {
              restoreDraft();
            })
            .catch(() => {
              clearDraft();
            });
        } else {
          clearDraft();
        }
      } catch {
        clearDraft();
      }
    }
  }

  if (isEdit.value) {
    loadingItem.value = true;
    try {
      const [response] = await Promise.all([
        api.item.getItem(route.query.edit as string),
        categoriesReady,
      ]);
      const item = response.data;
      form.title = item.title ?? '';
      form.description = item.description ?? '';
      form.price = item.price ?? null;
      form.originalPrice = item.originalPrice ?? null;
      form.categoryId = item.categoryId ?? null;
      form.condition = item.condition ?? 'LIKE_NEW';
      originalDelivery.value = String(item.deliveryMethod ?? '');
      form.deliveryMethod = originalDelivery.value;
      form.location = item.location ?? '';
      // 详情接口返回脱敏联系方式。只将新输入的值提交给编辑接口。
      savedPhone.value = item.contactPhone || item.phone || '';
      savedWechat.value =
        item.contactType === 'WECHAT'
          ? item.contactInfo || ''
          : item.wechat || '';
      savedQq.value =
        item.contactType === 'QQ' ? item.contactInfo || '' : item.qq || '';
      form.images = getItemImageUrls(item);

      // 根据 categoryId 反推级联路径
      if (item.categoryId) {
        const path = categoryStore.getCategoryPath(item.categoryId);
        if (path.length) cascaderPath.value = path.map((c) => c.id);
      }
    } catch {
      ElMessage.error('获取物品信息失败');
      router.replace('/user/items');
    } finally {
      loadingItem.value = false;
    }
  }
});
</script>

<style src="../styles/publish.css"></style>
