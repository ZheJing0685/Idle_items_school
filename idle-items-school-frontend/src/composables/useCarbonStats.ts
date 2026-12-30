import { ref } from 'vue';
import api from '@/api';
import type { CarbonStats } from '@/api/services/carbon';
import { logger } from '@/utils/logger';

function normalizeStats(data: Partial<CarbonStats> = {}): CarbonStats {
  return {
    monthlySavingKg: data.monthlySavingKg ?? 0,
    totalSavingKg: data.totalSavingKg ?? 0,
    treeEquivalent: data.treeEquivalent ?? 0,
    transactionCount: data.transactionCount ?? 0,
    participantCount: data.participantCount ?? 0,
  };
}

export function useCarbonStats() {
  const carbonStats = ref(normalizeStats());
  const carbonStatsLoaded = ref(false);

  async function loadCarbonStats() {
    try {
      const { data } = await api.carbon.getStats();
      if (data) {
        carbonStats.value = normalizeStats(data);
        carbonStatsLoaded.value = true;
      }
    } catch (error) {
      carbonStatsLoaded.value = false;
      logger.error('获取碳减排统计失败，使用默认值', error);
    }
  }

  return { carbonStats, carbonStatsLoaded, loadCarbonStats };
}
