<template>
  <section class="not-found-page">
    <img class="not-found-graphic" :src="art" alt="" />
    <strong>404</strong>
    <h1>页面不存在</h1>
    <p>链接可能已失效，回首页看看其他闲置吧。</p>
    <div class="not-found-actions">
      <router-link to="/">返回首页</router-link>
      <button type="button" @click="goBack">返回上一页</button>
    </div>
  </section>
</template>
<script setup lang="ts">
import { useRouter } from 'vue-router';
const art = import.meta.env.BASE_URL + 'campus.png';
const router = useRouter();
function goBack() {
  if (window.history.state?.back) router.back();
  else void router.replace('/');
}
</script>
<style scoped>
.not-found-page { text-align:center; padding:94px 0 48px; }
.not-found-graphic { display:block; width:min(90%,435px); margin:0 auto 11px; }
strong { color:var(--primary-color); font-size:64px; line-height:86px; }
h1 { margin:7px 0 13px; font-size:29px; line-height:42px; }
p { margin:0 auto 35px; font-size:15px; line-height:30px; color:var(--text-muted); }
.not-found-actions {display:flex; justify-content:center; gap:11px;}
a,button { width:143px; border-radius:99px; font-size:14px; line-height:44px; background:var(--primary-color); color:white; font-weight:500; }
button { background:var(--bg-surface); color:var(--text-secondary); box-shadow: inset 0 0 0 1px var(--border-default); }
@media(max-width:767px){ .not-found-page {padding-top:90px;} .not-found-graphic {max-width:304px;} strong {font-size:58px;} h1{font-size:24px;} p{font-size:14px;} }
</style>
