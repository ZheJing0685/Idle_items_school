import { get, post, del, put } from '../config/http';
import type { SystemConfig } from '../../types/api';

const configService = {
  getAllConfigs() {
    return get<Record<string, unknown>>('/configs');
  },

  getConfig(configKey: string) {
    return get<unknown>(`/configs/${configKey}`);
  },

  getConfigsByGroup(groupName: string) {
    return get<Record<string, unknown>>(`/configs/group/${groupName}`);
  },

  saveConfig(configKey: string, configValue: string, description?: string) {
    const form = new URLSearchParams({ configKey, configValue });
    if (description !== undefined) form.set('description', description);
    return post<SystemConfig>('/configs', form);
  },

  updateCampus(key: string, value: string, expected: unknown) {
    return put<SystemConfig>('/configs/campus', { key, value, expected });
  },

  deleteConfig(configKey: string) {
    return del<void>(`/configs/${configKey}`);
  },

  clearConfigCache() {
    return post<void>('/configs/cache/clear');
  },

  reloadConfigCache() {
    return post<void>('/configs/cache/reload');
  },
};

export default configService;
