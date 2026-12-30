import { computed, shallowRef } from 'vue';
import { get } from '@/api/config/http';

interface Notice {
  id: string;
  title: string;
  content: string;
  place: '首页横幅' | '站内通知';
  updated: number;
}
interface PublicSite {
  name: string;
  enabled: boolean;
  banner: string;
  rules: string;
  notices: Notice[];
}
export const defaults = {
  name: '闲物校园',
  enabled: true,
  banner: '让闲置流动，让校园更绿',
  rules: '请在校内公共场所见面，验货后再确认收货。',
};
export const campus = shallowRef<PublicSite>({ ...defaults, notices: [] });
export const banners = computed(() =>
  campus.value.notices.filter((row) => row.place === '首页横幅')
);
export const bulletins = computed(() =>
  campus.value.notices.filter((row) => row.place === '站内通知')
);
let requestId = 0;
export function announceCampusUpdate() {
  if (!('BroadcastChannel' in window)) return;
  const channel = new BroadcastChannel('campus-updates');
  channel.postMessage('refresh');
  channel.close();
}
export async function refreshCampus() {
  const current = ++requestId;
  try {
    const { code, data } = await get<PublicSite>('/home/campus');
    if (
      current !== requestId ||
      code !== 200 ||
      !data?.name ||
      !Array.isArray(data.notices)
    )
      return;
    const oldName = campus.value.name;
    campus.value = data;
    if (document.title.endsWith(oldName))
      document.title = document.title.slice(0, -oldName.length) + data.name;
  } catch {
    // Keep the last complete public configuration while the server is unavailable.
  }
}
