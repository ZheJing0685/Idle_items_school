<template>
  <AuthFrame class="register-page">
    <h1 class="card-title">创建账号</h1>
    <el-form
      ref="registerFormRef"
      :model="registerForm"
      :rules="registerRules"
      class="register-form"
      label-position="top"
      hide-required-asterisk
      @submit.prevent="handleRegister"
    >
      <div class="form-row">
        <el-form-item label="用户名" prop="username" class="form-group">
          <el-input v-model="registerForm.username" placeholder="3-20个字符" />
        </el-form-item>
        <el-form-item label="昵称" prop="nickname" class="form-group">
          <el-input v-model="registerForm.nickname" placeholder="请输入昵称" />
        </el-form-item>
      </div>

      <el-form-item label="密码" prop="password" class="form-group">
        <el-input
          v-model="registerForm.password"
          type="password"
          show-password
          placeholder="请输入密码"
          autocomplete="new-password"
        />
      </el-form-item>

      <p class="password-tip">8–32 位，包含大小写字母、数字和特殊字符。</p>
      <div class="form-row">
        <el-form-item label="邮箱" prop="email" class="form-group">
          <el-input v-model="registerForm.email" placeholder="请输入邮箱" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone" class="form-group">
          <el-input v-model="registerForm.phone" placeholder="请输入手机号" />
        </el-form-item>
      </div>

      <div class="form-terms">
        <label class="remember-check">
          <input type="checkbox" v-model="agreedToTerms" />
          <span class="terms-text">
            我已阅读并同意<button
              type="button"
              class="terms-link"
              @click="policy = '用户服务协议'"
            >
              《用户服务协议》</button
            >和<button
              type="button"
              class="terms-link"
              @click="policy = '隐私政策'"
            >
              《隐私政策》
            </button>
          </span>
        </label>
      </div>

      <el-button
        type="primary"
        native-type="submit"
        class="submit-btn"
        :loading="loading"
        :disabled="!agreedToTerms"
        size="large"
      >
        {{ loading ? '注册中...' : '注册' }}
      </el-button>
    </el-form>

    <div class="card-footer">
      <span class="footer-text">已有账号？</span>
      <router-link to="/login" class="footer-link">去登录</router-link>
    </div>
    <el-dialog
      :model-value="!!policy"
      :title="policy"
      width="440px"
      @close="policy = ''"
    >
      <p v-if="policy === '用户服务协议'" class="trade-rules">
        {{ campus.rules }}
      </p>
      <p v-else>
        账号用于登录和管理闲置物品。昵称和头像会展示给其他用户，邮箱用于找回密码，手机号用于联系交易双方。
      </p>
    </el-dialog>
  </AuthFrame>
</template>

<script setup lang="ts">
import AuthFrame from '../components/AuthFrame.vue';

import { campus } from '@/campus';
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, type FormInstance } from 'element-plus';
import { userStore } from '@/store';
import { formRules } from '@/utils/validator';

const router = useRouter();
const loading = ref(false);
const policy = ref('');
const agreedToTerms = ref(false);
const store = userStore();
const registerFormRef = ref<FormInstance>();

const registerForm = reactive({
  username: '',
  password: '',
  email: '',
  phone: '',
  nickname: '',
});

const registerRules = {
  username: formRules.username,
  nickname: formRules.nickname,
  password: formRules.password,
  email: formRules.email,
  phone: formRules.phone,
};

const handleRegister = async () => {
  if (!agreedToTerms.value) {
    ElMessage.warning('请先阅读并同意用户协议');
    return;
  }

  const valid = await registerFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  try {
    loading.value = true;
    const response = await store.register(registerForm);
    if (!response) {
      ElMessage.error(store.authError || '注册失败');
      return;
    }
    ElMessage.success('注册成功！');
    router.push('/');
  } catch (error: unknown) {
    const err = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    const msg = err.response?.data?.message || err.message || '注册失败';
    ElMessage.error(msg);
  } finally {
    loading.value = false;
  }
};
</script>
