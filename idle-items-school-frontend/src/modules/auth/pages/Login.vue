<template>
  <AuthFrame class="login-page">
    <h1 class="card-title">欢迎回来</h1>
    <el-form
      ref="loginFormRef"
      :model="loginForm"
      :rules="loginRules"
      class="login-form"
      label-position="top"
      hide-required-asterisk
      @submit.prevent="handleLogin"
    >
      <el-form-item label="用户名" prop="username" class="form-group">
        <el-input
          v-model="loginForm.username"
          autocomplete="username"
          placeholder="请输入用户名"
        />
      </el-form-item>

      <el-form-item label="密码" prop="password" class="form-group">
        <el-input
          v-model="loginForm.password"
          type="password"
          autocomplete="current-password"
          show-password
          placeholder="请输入密码"
        />
      </el-form-item>

      <div class="form-options">
        <label class="remember-check">
          <input type="checkbox" v-model="rememberMe" />
          <span class="check-label">记住我</span>
        </label>
        <router-link to="/forgot-password" class="forgot-link"
          >忘记密码？</router-link
        >
      </div>

      <el-button
        type="primary"
        native-type="submit"
        class="submit-btn"
        :loading="loading"
        size="large"
      >
        {{ loading ? '登录中...' : '登录' }}
      </el-button>
    </el-form>

    <div class="card-footer">
      <span class="footer-text">还没有账号？</span>
      <router-link to="/register" class="footer-link">立即注册</router-link>
    </div>
  </AuthFrame>
</template>

<script setup lang="ts">
import AuthFrame from '../components/AuthFrame.vue';

import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, type FormInstance } from 'element-plus';
import { userStore } from '@/store';

const router = useRouter();
const loading = ref(false);
const rememberMe = ref(false);
const store = userStore();

const loginFormRef = ref<FormInstance>();

const loginForm = reactive({
  username: '',
  password: '',
});

const loginRules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 3, max: 20, message: '用户名长度3-20个字符', trigger: 'blur' },
  ],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
};

const handleLogin = async () => {
  const valid = await loginFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  try {
    loading.value = true;
    const response = await store.login(
      loginForm.username,
      loginForm.password,
      rememberMe.value
    );
    if (!response) {
      ElMessage.error(store.authError || '登录失败');
      return;
    }
    ElMessage.success('登录成功');

    // 检测是否有待处理的购买意图
    const pendingPurchase = sessionStorage.getItem('pendingPurchase');
    if (pendingPurchase) {
      sessionStorage.removeItem('pendingPurchase');
      const purchaseData = JSON.parse(pendingPurchase);
      ElMessage.info('请重新下单');
      router.push(`/item/${purchaseData.itemId}`);
      return;
    }

    const redirectPath = localStorage.getItem('redirectPath');
    if (redirectPath) {
      localStorage.removeItem('redirectPath');
      router.push(redirectPath);
    } else {
      router.push('/');
    }
  } catch (error: unknown) {
    const err = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    const msg = err.response?.data?.message || err.message || '登录失败';
    ElMessage.error(msg);
  } finally {
    loading.value = false;
  }
};

defineExpose({ rules: loginRules });
</script>
