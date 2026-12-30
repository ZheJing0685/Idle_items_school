import { ref, watch } from 'vue';
import { useCategoryStore } from '@/store/category';
import type { CategoryInfo } from '@/types/api';

interface PublishForm {
  title: string;
  categoryId: number | null;
}

interface CategorySuggestion {
  id: number;
  name: string;
  icon: string;
}

/** 关键词 → 分类名称映射，用于标题自动建议分类 */
const categoryKeywordMap: Record<string, string> = {
  // 数码电子
  '手机': '数码电子', 'iphone': '数码电子', '华为': '数码电子', '小米': '数码电子',
  '电脑': '数码电子', '笔记本': '数码电子', 'macbook': '数码电子', '键盘': '数码电子',
  '耳机': '数码电子', '相机': '数码电子', '平板': '数码电子', 'ipad': '数码电子',
  '手表': '数码电子', '充电': '数码电子', '数据线': '数码电子', '显示器': '数码电子',
  '鼠标': '数码电子', '硬盘': '数码电子', 'u盘': '数码电子',
  // 教材书籍
  '教材': '教材书籍', '课本': '教材书籍', '书': '教材书籍', '资料': '教材书籍',
  '考研': '教材书籍', '四六级': '教材书籍', '英语': '教材书籍', '数学': '教材书籍',
  '小说': '教材书籍', '文学': '教材书籍', '专业书': '教材书籍',
  // 生活用品
  '台灯': '生活用品', '水杯': '生活用品', '雨伞': '生活用品', '收纳': '生活用品',
  '床': '生活用品', '被子': '生活用品', '枕头': '生活用品', '衣架': '生活用品',
  '风扇': '生活用品', '暖水袋': '生活用品', '洗衣': '生活用品',
  // 运动户外
  '球拍': '运动户外', '篮球': '运动户外', '足球': '运动户外', '羽毛球': '运动户外',
  '哑铃': '运动户外', '瑜伽': '运动户外', '跑步': '运动户外',
  // 服饰鞋包
  '衣服': '服饰鞋包', '外套': '服饰鞋包', '鞋子': '服饰鞋包', '包': '服饰鞋包',
  '帽子': '服饰鞋包', '围巾': '服饰鞋包',
  // 游戏动漫
  '游戏': '游戏动漫', 'switch': '游戏动漫', 'ps5': '游戏动漫', '手办': '游戏动漫',
  '漫画': '游戏动漫', '周边': '游戏动漫',
  // 美妆护肤
  '口红': '美妆护肤', '面霜': '美妆护肤', '精华': '美妆护肤', '防晒': '美妆护肤',
  '粉底': '美妆护肤', '面膜': '美妆护肤',
};

function suggestion(category: CategoryInfo): CategorySuggestion {
  return { id: category.id, name: category.name, icon: category.icon || '📦' };
}

function matchCategoryByTitle(title: string, categories: CategoryInfo[]): CategorySuggestion | null {
  const lower = title.toLowerCase();
  // 同一标题可能命中多个关键词，按原有词表顺序选择第一个匹配分类。
  for (const [keyword, parentName] of Object.entries(categoryKeywordMap)) {
    if (!lower.includes(keyword)) continue;

    const matched = categories.find(category => category.name === parentName);
    if (matched) {
      const child = matched.children?.find(item => lower.includes(item.name.toLowerCase()));
      return suggestion(child ?? matched);
    }

    const partial = categories.find(category =>
      category.name.includes(parentName) || parentName.includes(category.name),
    );
    if (partial) return suggestion(partial);
  }

  const words = lower.split(/[\s,，、/\-.]+/).filter(Boolean);
  for (const word of words) {
    const matched = categories.find(category =>
      category.name.toLowerCase().includes(word) ||
      (category.level === 1 && category.name.includes('其他')),
    );
    if (!matched || (matched.name.includes('其他') && word.length < 3)) continue;
    return suggestion(matched);
  }
  return null;
}

export function usePublishCategory(form: PublishForm) {
  const categoryStore = useCategoryStore();
  const cascaderPath = ref<number[]>([]);
  const suggestedCategory = ref<CategorySuggestion | null>(null);

  // 级联选择器会在更新路径后立即校验表单，校验前先同步所选分类。
  watch(cascaderPath, (path) => {
    if (!path) {
      cascaderPath.value = [];
      return;
    }
    form.categoryId = path.length > 0 ? path[path.length - 1] : null;
  }, { flush: 'sync' });

  watch(() => form.title, (title, _previous, onCleanup) => {
    if (!title || title.trim().length < 2 || cascaderPath.value.length > 0) {
      suggestedCategory.value = null;
      return;
    }
    const timer = setTimeout(() => {
      suggestedCategory.value = matchCategoryByTitle(title, categoryStore.flatCategories);
    }, 400);
    onCleanup(() => clearTimeout(timer));
  });

  function applySuggestion(category: CategorySuggestion) {
    cascaderPath.value = categoryStore.getCategoryPath(category.id).map(item => item.id);
    form.categoryId = category.id;
    suggestedCategory.value = null;
  }

  return { categoryStore, cascaderPath, suggestedCategory, applySuggestion };
}
