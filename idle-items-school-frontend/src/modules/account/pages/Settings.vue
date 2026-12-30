<template>
  <div class="preferences">
    <h2><router-link class="settings-back" to="/user" aria-label="返回个人中心"><ChevronLeft /></router-link>设置</h2>
    <section>
      <h3><User />基础信息</h3>
      <router-link to="/user/profile"
        >编辑个人资料 <span class="profile-summary">{{store.user?.nickname || store.user?.username}} <ChevronRight
      /></span></router-link>
      <label
        >深色模式 <el-switch :model-value="isDark" @change="toggle"
      /></label>
    </section>
    <section>
      <h3><Shield />隐私</h3>
      <label
        >在本机隐藏会话消息预览
        <el-switch v-model="hidden" @change="savePreference"
      /></label>
      <router-link to="/user/profile">管理联系方式 <ChevronRight /></router-link>
    </section>
    <section>
      <h3><LockKeyhole />账号</h3>
      <router-link to="/user/profile">绑定手机 <span>{{ store.user?.phone || '未设置' }} <ChevronRight /></span></router-link>
      <router-link to="/user/verification">校园认证 <span>{{ store.user?.verified ? '已认证' : '去认证' }} <ChevronRight /></span></router-link>
      <router-link to="/user/change-password"
        >修改密码 <ChevronRight
      /></router-link>
      <button @click="logout">退出登录</button>
    </section>
    <section>
      <h3><Info />关于</h3>
      <details>
        <summary>交易规则</summary>
        <p class="trade-rules">{{campus.rules}}</p>
      </details>
      <router-link to="/feedback">意见反馈 <ChevronRight /></router-link>
    </section>
  </div>
</template>
<script setup lang="ts">
import { campus } from '@/campus';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { User, ChevronLeft, ChevronRight, Shield, LockKeyhole, Info } from 'lucide-vue-next';
import { ElMessage, ElMessageBox } from 'element-plus';
import { userStore } from '@/store';
import { useDarkMode } from '@/composables/useDarkMode';
import { readPrivacy, privacyKey } from '../privacy';
const store = userStore();
const router = useRouter();
const { isDark, toggle } = useDarkMode();
const hidden = ref(readPrivacy(store.user?.id));
function savePreference() {
  try {
    localStorage.setItem(privacyKey(store.user?.id), String(hidden.value));
  } catch {
    hidden.value = !hidden.value;
    ElMessage.error('浏览器无法保存此设置');
  }
}
async function logout() {
  const confirmed = await ElMessageBox.confirm(
    '退出后需重新登录才能查看订单和消息。',
    '退出登录',
    { confirmButtonText: '退出登录', cancelButtonText: '取消' }
  ).catch(() => false);
  if (!confirmed) return;
  await store.logout();
  await router.replace('/login');
}
</script>
<style scoped>
.preferences {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: start;
}
.preferences h2 {
  grid-column: 1/-1;
  font-size: 24px;
}
.preferences section {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 16px;
  padding: 16px 20px;
}
.preferences :is(a, label, h3, button) {
  display: flex;
  min-height: 52px;
  align-items: center;
  justify-content: space-between;
  color: inherit;
  gap: 8px;
  font-size: 14px;
}
.preferences h3 {
  justify-content: start;
  font-size: 17px;
}
.preferences svg {
  width: 19px;
  color: var(--primary-color);
}
.preferences section > * + * {
  border-top: 1px solid var(--border-subtle);
}
.preferences button {
  width: 100%;
  background: none;
  color: var(--error-color);
  cursor: pointer;
}
.preferences details {
  padding-block: 14px;
  font-size: 14px;
  cursor: pointer;
}
.preferences p {
  padding-top: 12px;
  color: var(--text-muted);
}
@media (max-width: 767px) {
  .preferences {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}
  .preferences .settings-back { display: none; }
  .profile-summary { display:flex; align-items:center; min-width:0; overflow-wrap:anywhere; color:var(--text-muted); }
  @media(max-width:767px){
    .preferences h2 { position:relative; background:var(--bg-surface); margin-inline:-16px; text-align:center; font-size:18px; line-height:60px; }
    .preferences .settings-back { display:grid; position:absolute; left:8px; top:4px; width:44px; justify-content:center; }
  }
.preferences { gap:16px 24px; }
.preferences h2 {display:flex; align-items:center; gap:10px; line-height:38px; letter-spacing:0;}
.preferences .settings-back {display:flex; color:var(--text-secondary);}
.preferences section {padding:18px 20px; border-radius:16px;}
.preferences h3 {gap:9px; font-size:17px; margin:0 0 6px;}
.preferences section > :is(a,label) {min-height:54px; border-top:1px solid var(--border-subtle);}
.preferences a > span {display:flex; align-items:center; gap:8px; color:var(--text-muted);}
.preferences section h3 + * {border-top:0;}
.preferences .trade-rules {padding-block:8px 14px;}
@media(max-width:767px){
  .preferences {display:block;}
  .preferences section {margin-bottom:12px; padding:12px 15px;}
  .preferences h2 {margin-bottom:14px;}
  .preferences section h3 {min-height:42px; margin-bottom:0; font-size:15px;}
  .preferences section > :is(a,label) {min-height:50px;}
}
</style>
