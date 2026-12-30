<template>
  <div class="verification-page">
    <PageHeader title="实名认证" />
    <nav class="verification-steps" aria-label="实名认证进度">
      <span
        :class="{ active: !verificationStatus, complete: !!verificationStatus }"
        ><i>{{ verificationStatus ? '✓' : '1' }}</i
        >填写资料</span
      ><b :class="{ complete: !!verificationStatus }"></b>
      <span
        :class="{
          active: verificationStatus?.status === 'pending',
          complete: verificationStatus?.status === 'approved',
        }"
        ><i>{{ verificationStatus?.status === 'approved' ? '✓' : '2' }}</i
        >平台审核</span
      ><b :class="{ complete: verificationStatus?.status === 'approved' }"></b>
      <span :class="{ active: verificationStatus?.status === 'approved' }"
        ><i>3</i>认证完成</span
      >
    </nav>

    <!-- 认证状态展示 -->
    <VerificationStatus
      v-if="verificationStatus"
      :status="verificationStatus.status"
      :title="statusHeadings[verificationStatus.status]"
      :description="
        verificationStatus.status === 'pending'
          ? '审核结果将通过消息通知发送给你。'
          : verificationStatus.status === 'approved'
            ? '你可以在设置中查看认证状态。'
            : '请根据驳回原因修改资料后重新提交。'
      "
      :reason="verificationStatus.rejectReason"
    >
      <template #action>
        <el-button
          v-if="verificationStatus.status === 'rejected'"
          @click="resetVerification"
          type="primary"
        >
          重新提交
        </el-button>
        <router-link
          v-if="verificationStatus.status === 'pending'"
          to="/user/notifications"
          class="verification-primary"
          >查看消息通知</router-link
        >
        <router-link
          to="/user/settings"
          :class="
            verificationStatus.status === 'approved'
              ? 'verification-primary'
              : 'verification-return'
          "
          >返回设置</router-link
        >
      </template>
    </VerificationStatus>

    <!-- 认证表单 -->
    <div v-else class="verification-layout">
      <div class="form-card">
        <el-form
          :model="form"
          :rules="rules"
          ref="formRef"
          label-position="top"
          hide-required-asterisk
        >
          <el-form-item label="选择证件类型" prop="verificationType">
            <div
              class="verification-types"
              role="group"
              aria-label="选择证件类型"
            >
              <button
                v-for="type in verificationTypes"
                :key="type.value"
                type="button"
                :aria-pressed="form.verificationType === type.value"
                :class="{ selected: form.verificationType === type.value }"
                @click="form.verificationType = type.value"
              >
                {{ type.label }}
              </button>
            </div>
          </el-form-item>

          <el-form-item label="真实姓名" prop="name">
            <el-input
              v-model="form.name"
              placeholder="请输入您的真实姓名"
              maxlength="20"
            />
          </el-form-item>

          <!-- 身份证认证字段 -->
          <template v-if="form.verificationType === '1'">
            <el-form-item label="身份证号" prop="idCard">
              <el-input
                v-model="form.idCard"
                placeholder="请输入您的身份证号"
                maxlength="18"
              />
            </el-form-item>

            <el-form-item label="身份证正面照片" prop="idCardFront">
              <UploadArea
                v-model="form.idCardFront"
                text="点击上传身份证正面照片"
                hint="请上传清晰的身份证正面照片，确保信息可见"
                @upload="(f: File) => (uploadFiles.idCardFront = f)"
              />
            </el-form-item>

            <el-form-item label="身份证反面照片" prop="idCardBack">
              <UploadArea
                v-model="form.idCardBack"
                text="点击上传身份证反面照片"
                hint="请上传清晰的身份证反面照片，确保信息可见"
                @upload="(f: File) => (uploadFiles.idCardBack = f)"
              />
            </el-form-item>
          </template>

          <!-- 学生证认证字段 -->
          <template v-if="form.verificationType === '2'">
            <el-form-item label="学号" prop="studentId">
              <el-input
                v-model="form.studentId"
                placeholder="请输入您的学号"
                maxlength="20"
              />
            </el-form-item>

            <el-form-item label="学校" prop="school">
              <el-input
                v-model="form.school"
                placeholder="请输入您的学校名称"
                maxlength="50"
              />
            </el-form-item>

            <el-form-item label="学生证照片" prop="studentCard">
              <UploadArea
                v-model="form.studentCard"
                text="点击上传学生证照片"
                hint="请上传清晰的学生证照片，确保信息可见"
                @upload="(f: File) => (uploadFiles.studentCard = f)"
              />
            </el-form-item>
          </template>

          <!-- 教师证认证字段 -->
          <template v-if="form.verificationType === '3'">
            <el-form-item label="教师证号" prop="teacherId">
              <el-input
                v-model="form.teacherId"
                placeholder="请输入您的教师证号"
                maxlength="20"
              />
            </el-form-item>

            <el-form-item label="学校" prop="school">
              <el-input
                v-model="form.school"
                placeholder="请输入您的学校名称"
                maxlength="50"
              />
            </el-form-item>

            <el-form-item label="教师证照片" prop="teacherCard">
              <UploadArea
                v-model="form.teacherCard"
                text="点击上传教师证照片"
                hint="请上传清晰的教师证照片，确保信息可见"
                @upload="(f: File) => (uploadFiles.teacherCard = f)"
              />
            </el-form-item>
          </template>

          <el-form-item prop="agreePrivacy">
            <el-checkbox v-model="form.agreePrivacy"
              >我已阅读并同意<button
                type="button"
                class="privacy-link"
                @click="privacyOpen = true"
              >
                《隐私协议》
              </button></el-checkbox
            >
          </el-form-item>

          <el-form-item>
            <el-button
              type="primary"
              @click="submitForm"
              :loading="loading"
              size="large"
            >
              提交认证
            </el-button>
          </el-form-item>
        </el-form>
      </div>
      <aside class="verification-help">
        <h2>照片要求</h2>
        <div class="document-sample" aria-hidden="true">
          <strong>{{ documentTitle }}</strong>
          <div>
            <i></i><span><b></b><b></b><b></b></span>
          </div>
        </div>
        <ul>
          <li>姓名、号码和学校清晰可见</li>
          <li>保留证件四角，避免反光和遮挡</li>
          <li>每张图片不超过 5 MB</li>
        </ul>
      </aside>
    </div>
    <el-dialog v-model="privacyOpen" title="隐私协议" width="460px">
      <p>
        提交的姓名、证件号码与照片用于校园身份审核，请检查资料清晰后再提交。
      </p>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox, type FormInstance } from 'element-plus';
import api from '@/api';
import type { VerificationRequest, VerificationStatusInfo } from '@/types/api';
import PageHeader from '@/components/common/PageHeader.vue';
import VerificationStatus from '../components/VerificationStatus.vue';
import UploadArea from '../components/UploadArea.vue';

const formRef = ref<FormInstance | null>(null);
const loading = ref(false);
const verificationStatus = ref<VerificationStatusInfo | null>(null);
const privacyOpen = ref(false);
const statusHeadings = {
  pending: '资料审核中',
  approved: '实名认证已通过',
  rejected: '认证未通过',
  unverified: '未认证',
};
const verificationTypes = [
  { value: '2', label: '学生证' },
  { value: '1', label: '身份证' },
  { value: '3', label: '教师证' },
];
const documentTitle = computed(
  () =>
    ({ '1': '身份证', '2': '学生证', '3': '教师证' })[form.verificationType] ||
    '证件'
);

const uploadFiles = reactive<Record<string, File | null>>({
  idCardFront: null,
  idCardBack: null,
  studentCard: null,
  teacherCard: null,
});

const form = reactive({
  verificationType: '2',
  name: '',
  idCard: '',
  idCardFront: '',
  idCardBack: '',
  studentId: '',
  school: '',
  studentCard: '',
  teacherId: '',
  teacherCard: '',
  agreePrivacy: false,
});

const rules = {
  verificationType: [
    { required: true, message: '请选择认证类型', trigger: 'change' },
  ],
  name: [
    { required: true, message: '请输入真实姓名', trigger: 'blur' },
    {
      pattern: /^[\u4e00-\u9fa5]{2,20}$/,
      message: '请输入正确的中文姓名',
      trigger: 'blur',
    },
  ],
  idCard: [
    {
      validator: (
        _rule: unknown,
        value: string,
        callback: (err?: Error) => void
      ) => {
        if (form.verificationType === '1') {
          if (!value) {
            callback(new Error('请输入身份证号'));
          } else if (!/^\d{17}[\dX]$/i.test(value)) {
            callback(new Error('身份证号格式不正确，应为18位'));
          } else {
            // 校验位验证
            const weight = [
              7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2,
            ];
            const checkCode = [
              '1',
              '0',
              'X',
              '9',
              '8',
              '7',
              '6',
              '5',
              '4',
              '3',
              '2',
            ];
            let sum = 0;
            for (let i = 0; i < 17; i++) {
              sum += parseInt(value[i]) * weight[i];
            }
            const expected = checkCode[sum % 11];
            if (expected !== value[17].toUpperCase()) {
              callback(new Error('身份证号校验位不正确'));
            } else {
              callback();
            }
          }
        } else {
          callback();
        }
      },
      trigger: 'blur',
    },
  ],
  idCardFront: [
    {
      validator: (
        _rule: unknown,
        value: string,
        callback: (err?: Error) => void
      ) => {
        if (form.verificationType === '1' && !value) {
          callback(new Error('请上传身份证正面照片'));
        } else {
          callback();
        }
      },
      trigger: 'change',
    },
  ],
  idCardBack: [
    {
      validator: (
        _rule: unknown,
        value: string,
        callback: (err?: Error) => void
      ) => {
        if (form.verificationType === '1' && !value) {
          callback(new Error('请上传身份证反面照片'));
        } else {
          callback();
        }
      },
      trigger: 'change',
    },
  ],
  studentId: [
    {
      validator: (
        _rule: unknown,
        value: string,
        callback: (err?: Error) => void
      ) => {
        if (form.verificationType === '2') {
          if (!value) {
            callback(new Error('请输入学号'));
          } else if (value.length > 50) {
            callback(new Error('学号长度不能超过50位'));
          } else {
            callback();
          }
        } else {
          callback();
        }
      },
      trigger: 'blur',
    },
  ],
  school: [
    {
      validator: (
        _rule: unknown,
        value: string,
        callback: (err?: Error) => void
      ) => {
        if (
          (form.verificationType === '2' || form.verificationType === '3') &&
          !value
        ) {
          callback(new Error('请输入学校名称'));
        } else {
          callback();
        }
      },
      trigger: 'blur',
    },
  ],
  studentCard: [
    {
      validator: (
        _rule: unknown,
        value: string,
        callback: (err?: Error) => void
      ) => {
        if (form.verificationType === '2' && !value) {
          callback(new Error('请上传学生证照片'));
        } else {
          callback();
        }
      },
      trigger: 'change',
    },
  ],
  teacherId: [
    {
      validator: (
        _rule: unknown,
        value: string,
        callback: (err?: Error) => void
      ) => {
        if (form.verificationType === '3') {
          if (!value) {
            callback(new Error('请输入教师工号'));
          } else if (value.length > 50) {
            callback(new Error('教师工号长度不能超过50位'));
          } else {
            callback();
          }
        } else {
          callback();
        }
      },
      trigger: 'blur',
    },
  ],
  teacherCard: [
    {
      validator: (
        _rule: unknown,
        value: string,
        callback: (err?: Error) => void
      ) => {
        if (form.verificationType === '3' && !value) {
          callback(new Error('请上传教师证照片'));
        } else {
          callback();
        }
      },
      trigger: 'change',
    },
  ],
  agreePrivacy: [
    {
      required: true,
      type: 'enum' as const,
      enum: [true],
      message: '请阅读并同意隐私协议',
      trigger: 'change',
    },
  ],
};

const checkVerificationStatus = async () => {
  try {
    const response = await api.verification.getStatus();
    if (response.code === 200) {
      const { data } = response;
      verificationStatus.value =
        data?.status && data.status !== 'unverified' ? data : null;
    }
  } catch {
    verificationStatus.value = null;
  }
};

const getStatusText = (status: string) => {
  const map: Record<string, string> = {
    approved: '已认证',
    pending: '审核中',
    rejected: '未通过',
  };
  return map[status] || status;
};

const getStatusDescription = (status: string) => {
  const map: Record<string, string> = {
    approved: '恭喜您，认证已通过！',
    pending: '您的认证信息正在审核中，通常需要1-2个工作日',
    rejected: '很抱歉，您的认证信息未通过审核',
  };
  return map[status] || '';
};

const detectRealType = (
  buffer: ArrayBuffer
): { mime: string; ext: string } | null => {
  const bytes = new Uint8Array(buffer, 0, 8);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
  if (hex.startsWith('FF D8 FF')) return { mime: 'image/jpeg', ext: 'jpg' };
  if (hex.startsWith('89 50 4E 47')) return { mime: 'image/png', ext: 'png' };
  if (hex.startsWith('52 49 46 46')) return { mime: 'image/webp', ext: 'webp' };
  return null;
};

const uploadImage = async (file: File): Promise<string> => {
  const buffer = await file.arrayBuffer();
  const real = detectRealType(buffer);
  const mime = real?.mime || file.type || 'image/png';
  const ext = real?.ext || 'png';
  const name = file.name.replace(/\.[^.]+$/, '') + '.' + ext;
  const blob = new Blob([buffer], { type: mime });
  const formData = new FormData();
  formData.append('file', blob, name);
  const response = await api.verification.upload(formData);
  if (response.code !== 200 || !response.data?.url)
    throw new Error(response.message || '上传失败');
  return response.data.url;
};

const submitForm = async () => {
  if (!formRef.value) return;
  await formRef.value.validate(async (valid) => {
    if (valid) {
      loading.value = true;
      try {
        let idCardFront = form.idCardFront;
        let idCardBack = form.idCardBack;
        let studentCard = form.studentCard;
        let teacherCard = form.teacherCard;
        if (form.verificationType === '1') {
          idCardFront = uploadFiles.idCardFront
            ? await uploadImage(uploadFiles.idCardFront)
            : idCardFront;
          idCardBack = uploadFiles.idCardBack
            ? await uploadImage(uploadFiles.idCardBack)
            : idCardBack;
        } else if (form.verificationType === '2') {
          studentCard = uploadFiles.studentCard
            ? await uploadImage(uploadFiles.studentCard)
            : studentCard;
        } else if (form.verificationType === '3') {
          teacherCard = uploadFiles.teacherCard
            ? await uploadImage(uploadFiles.teacherCard)
            : teacherCard;
        }
        const submitData: VerificationRequest = {
          verificationType: form.verificationType,
          realName: form.name,
        };
        if (form.verificationType === '1') {
          submitData.idCard = form.idCard;
          submitData.idCardFront = idCardFront;
          submitData.idCardBack = idCardBack;
        } else if (form.verificationType === '2') {
          submitData.studentId = form.studentId;
          submitData.school = form.school;
          submitData.studentCard = studentCard;
        } else if (form.verificationType === '3') {
          submitData.teacherId = form.teacherId;
          submitData.school = form.school;
          submitData.teacherCard = teacherCard;
        }
        const response = await api.verification.submit(submitData);
        if (response.code === 200) {
          ElMessage.success('认证信息提交成功，正在审核中');
          await checkVerificationStatus();
        } else {
          ElMessage.error(response.message || '提交失败');
        }
      } catch (error: unknown) {
        const apiErr = error as {
          response?: { data?: { message?: string } };
          message?: string;
        };
        const msg =
          apiErr?.response?.data?.message ||
          apiErr?.message ||
          '提交失败，请稍后重试';
        ElMessage.error(msg);
      } finally {
        loading.value = false;
      }
    }
  });
};

const resetVerification = () => {
  ElMessageBox.confirm('确定要重新提交认证信息吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning',
  }).then(() => {
    verificationStatus.value = null;
    form.name = '';
    form.studentId = '';
    form.school = '';
    form.studentCard = '';
    form.agreePrivacy = false;
  });
};

onMounted(async () => {
  checkVerificationStatus();
});
</script>

<style scoped src="../styles/user-verification.css"></style>
