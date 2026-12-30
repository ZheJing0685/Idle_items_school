<template><component :is="icon" :size="22" aria-hidden="true" /></template>
<script setup lang="ts">
import { computed } from 'vue';
import {
  LayoutGrid,
  Laptop,
  Smartphone,
  Tablet,
  Headphones,
  Camera,
  Keyboard,
  BookOpen,
  Lamp,
  Bike,
  Shirt,
  Guitar,
  Package,
  PenTool,
} from 'lucide-vue-next';
const props = defineProps<{ name: string }>();
const categories = [
  { match: /全部/, icon: LayoutGrid },
  { match: /手机/, icon: Smartphone },
  { match: /平板|ipad/i, icon: Tablet },
  { match: /耳机|音响|音频/, icon: Headphones },
  { match: /相机|摄影/, icon: Camera },
  { match: /外设|键盘|鼠标/, icon: Keyboard },
  { match: /数码|电子|手机|电脑|电器/, icon: Laptop },
  { match: /书|教材|资料/, icon: BookOpen },
  { match: /生活|宿舍|家具/, icon: Lamp },
  { match: /运动|户外|交通|车/, icon: Bike },
  { match: /服|鞋|配饰/, icon: Shirt },
  { match: /乐器|兴趣|音乐/, icon: Guitar },
  { match: /文具|学习/, icon: PenTool },
];
const icon = computed(
  () => categories.find((c) => c.match.test(props.name))?.icon ?? Package
);
</script>
