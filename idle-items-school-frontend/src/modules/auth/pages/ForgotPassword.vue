<template>
  <AuthFrame class="forgot-password-page">
    <template v-if="step < 4">
      <h1 class="card-title" aria-live="polite">
        {{ ['忘记密码', '输入验证码', '设置新密码'][step - 1] }}
      </h1>
      <div class="progress" :aria-label="'第 ' + step + ' 步，共 3 步'">
        <i v-for="n in 3" :key="n" :class="{ active: n <= step }" />
      </div>
      <p class="card-subtitle" v-if="step === 1">
        请输入注册账号时使用的邮箱。
      </p>
      <p class="card-subtitle" v-else-if="step === 2">
        验证码已发送至 {{ maskedEmail }}
      </p>
      <p class="card-subtitle" v-else>请设置一个新的登录密码。</p>
      <form v-if="step === 1" class="step-content" @submit.prevent="sendCode">
        <label
          >邮箱地址<input
            v-model.trim="form.email"
            type="email"
            autocomplete="email"
            placeholder="请输入邮箱"
            class="form-input"
            required
        /></label>
        <button type="submit" class="submit-btn" :disabled="loading">
          {{ loading ? '发送中...' : '发送验证码' }}
        </button>
      </form>
      <form
        v-else-if="step === 2"
        class="step-content"
        @submit.prevent="verifyCode"
      >
        <div class="code-input">
          <span
            v-for="n in 6"
            :key="n"
            :class="{ current: n === form.code.length + 1 }"
            aria-hidden="true"
            >{{ form.code[n - 1] }}</span
          >
          <input
            v-model="form.code"
            inputmode="numeric"
            pattern="[0-9]{6}"
            aria-label="请输入6位验证码"
            autocomplete="one-time-code"
            maxlength="6"
            required
          />
        </div>
        <button
          type="button"
          class="resend"
          :disabled="loading || remaining > 0"
          @click="sendCode"
        >
          {{ remaining ? remaining + ' 秒后可重新发送' : '重新发送' }}
        </button>
        <button type="submit" class="submit-btn" :disabled="loading">
          {{ loading ? '验证中...' : '验证邮箱' }}
        </button>
      </form>
      <form v-else class="step-content" @submit.prevent="resetPassword">
        <label
          >新密码<el-input
            v-model="form.newPassword"
            type="password"
            autocomplete="new-password"
            show-password
            placeholder="请输入新密码"
        /></label>
        <p class="password-tip">8–32 位，包含大小写字母、数字和特殊字符。</p>
        <label
          >确认新密码<el-input
            v-model="form.confirmPassword"
            type="password"
            autocomplete="new-password"
            show-password
            placeholder="请再次输入新密码"
        /></label>
        <button type="submit" class="submit-btn" :disabled="loading">
          {{ loading ? '重置中...' : '重置密码' }}
        </button>
      </form>
      <div class="card-footer">
        <router-link to="/login">返回登录</router-link>
      </div>
    </template>
    <div v-else class="step-content success" role="status">
      <ShieldCheck :size="62" />
      <h1 class="card-title">密码已重置</h1>
      <p>请使用新密码登录{{ campus.name }}。</p>
      <button class="submit-btn" @click="goToLogin">返回登录</button>
    </div>
  </AuthFrame>
</template>

<script setup lang="ts">
import AuthFrame from '../components/AuthFrame.vue';
import { campus } from '@/campus';
import { ShieldCheck } from 'lucide-vue-next';
import { ref, reactive, computed, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import api from '@/api';

const router = useRouter();
const loading = ref(false);
const step = ref(1);

const form = reactive({
  email: '',
  code: '',
  newPassword: '',
  confirmPassword: '',
});

const maskedEmail = computed(() => form.email.replace(/^(.).*@/, '$1***@'));
const remaining = ref(0);
let timer: ReturnType<typeof setInterval>;
onUnmounted(() => clearInterval(timer));
const sendCode = async () => {
  if (remaining.value || loading.value) return;
  if (!form.email) {
    ElMessage.warning('请输入邮箱');
    return;
  }
  try {
    loading.value = true;
    await api.auth.forgotPassword(form.email);
    ElMessage.success('验证码已发送');
    form.code = '';
    step.value = 2;
    remaining.value = 60;
    timer = setInterval(() => {
      if (--remaining.value === 0) clearInterval(timer);
    }, 1000);
  } catch (error: unknown) {
    const err = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    const msg = err.response?.data?.message || err.message || '发送失败';
    ElMessage.error(msg);
  } finally {
    loading.value = false;
  }
};

const verifyCode = async () => {
  if (!form.code || form.code.length !== 6) {
    ElMessage.warning('请输入6位验证码');
    return;
  }
  try {
    loading.value = true;
    await api.auth.verifyCode(form.email, form.code);
    ElMessage.success('验证成功');
    clearInterval(timer);
    step.value = 3;
  } catch (error: unknown) {
    const err = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    const msg = err.response?.data?.message || err.message || '验证失败';
    ElMessage.error(msg);
  } finally {
    loading.value = false;
  }
};

const resetPassword = async () => {
  if (!form.newPassword || !form.confirmPassword) {
    ElMessage.warning('请填写所有字段');
    return;
  }
  if (form.newPassword !== form.confirmPassword) {
    ElMessage.warning('两次输入的密码不一致');
    return;
  }
  try {
    loading.value = true;
    await api.auth.resetPassword(form.email, form.code, form.newPassword);
    ElMessage.success('密码重置成功');
    step.value = 4;
  } catch (error: unknown) {
    const err = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    const msg = err.response?.data?.message || err.message || '重置失败';
    ElMessage.error(msg);
  } finally {
    loading.value = false;
  }
};

const goToLogin = () => {
  router.push('/login');
};
</script>
