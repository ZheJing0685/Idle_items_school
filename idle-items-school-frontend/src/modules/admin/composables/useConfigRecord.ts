import { onMounted, shallowRef, ref } from 'vue';
import { ElMessage } from 'element-plus';
import api from '@/api';
import { announceCampusUpdate, refreshCampus } from '@/campus';

export function useConfigRecord<T>(
  key: string,
  initial: T,
  valid: (value: unknown) => value is T
) {
  const data = shallowRef<T>(initial);
  const busy = ref(false);
  const failed = ref(false);
  let snapshot: unknown;
  async function fetchValue() {
    const response = await api.config.getConfig(key);
    if (response.code !== 200) throw new Error(response.message);
    return response.data ?? null;
  }
  async function load() {
    busy.value = true;
    try {
      const value = await fetchValue();
      const parsed: unknown =
        typeof value === 'string' ? JSON.parse(value) : value;
      if (parsed !== null && !valid(parsed)) throw new Error('配置格式错误');
      data.value = parsed ?? initial;
      snapshot = value;
      failed.value = false;
    } catch {
      failed.value = true;
    } finally {
      busy.value = false;
    }
  }
  async function save(next: T) {
    if (busy.value || failed.value) return false;
    busy.value = true;
    try {
      const value = JSON.stringify(next);
      const response = await api.config.updateCampus(key, value, snapshot);
      if (response.code !== 200) throw new Error(response.message);
      snapshot = value;
      data.value = next;
      announceCampusUpdate();
      void refreshCampus();
      ElMessage.success('保存成功');
      return true;
    } catch (error) {
      const message =
        error && typeof error === 'object' && 'message' in error
          ? error.message
          : null;
      ElMessage.error(
        typeof message === 'string' ? message : '保存失败，请刷新后重试'
      );
      return false;
    } finally {
      busy.value = false;
    }
  }
  onMounted(load);
  return { data, busy, failed, load, save };
}
