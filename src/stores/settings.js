/**
 * 设置 Store
 */
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import db from '../db/index.js';
import { validateApiKey } from '../services/ai.js';
import { exportToJSON, importFromJSON, clearAllData, requestPersistentStorage, getStorageInfo } from '../services/backup.js';

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref({});
  const darkMode = ref('system'); // 'light' | 'dark' | 'system'
  const apiKeyStatus = ref('未配置'); // '未配置' | '有效' | '无效'
  const storageInfo = ref({});
  const loading = ref(false);

  const isDark = computed(() => {
    if (darkMode.value === 'dark') return true;
    if (darkMode.value === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
  });

  async function loadSettings() {
    const keys = [
      'deepseek_api_key', 'deepseek_api_key_encrypted',
      'api_key_iv', 'api_key_salt', 'model',
      'daily_goal', 'weekly_review_goal', 'review_reminder_time',
      'theme', 'data_exported_at',
    ];

    const entries = await Promise.all(
      keys.map(async (key) => {
        const val = await db.getSetting(key);
        return [key, val];
      })
    );

    settings.value = Object.fromEntries(entries.filter(([, v]) => v !== null));

    const theme = settings.value.theme || 'system';
    darkMode.value = theme;

    const hasKey = !!(settings.value.deepseek_api_key || settings.value.deepseek_api_key_encrypted);
    apiKeyStatus.value = hasKey ? '已配置' : '未配置';

    storageInfo.value = await getStorageInfo();
  }

  async function updateSetting(key, value) {
    await db.setSetting(key, value);
    settings.value[key] = value;
  }

  async function setTheme(theme) {
    darkMode.value = theme;
    await updateSetting('theme', theme);
  }

  async function testApiKey() {
    loading.value = true;
    try {
      const result = await validateApiKey();
      apiKeyStatus.value = result.valid ? '有效' : '无效';
      return result;
    } finally {
      loading.value = false;
    }
  }

  async function clearApiKey() {
    await updateSetting('deepseek_api_key', null);
    await updateSetting('deepseek_api_key_encrypted', null);
    apiKeyStatus.value = '未配置';
  }

  async function exportData() {
    loading.value = true;
    try {
      await exportToJSON();
      await updateSetting('data_exported_at', new Date().toISOString());
    } finally {
      loading.value = false;
    }
  }

  async function importData(file) {
    loading.value = true;
    try {
      const result = await importFromJSON(file);
      await loadSettings();
      return result;
    } finally {
      loading.value = false;
    }
  }

  async function clearData() {
    loading.value = true;
    try {
      await clearAllData('confirm-clear');
      await loadSettings();
    } finally {
      loading.value = false;
    }
  }

  async function requestStorage() {
    const result = await requestPersistentStorage();
    storageInfo.value = await getStorageInfo();
    return result;
  }

  const dailyGoal = computed(() => Number(settings.value.daily_goal) || 70);
  const weeklyReviewGoal = computed(() => Number(settings.value.weekly_review_goal) || 50);

  return {
    settings, darkMode, apiKeyStatus, storageInfo, loading, isDark,
    dailyGoal, weeklyReviewGoal,
    loadSettings, updateSetting, setTheme, testApiKey, clearApiKey,
    exportData, importData, clearData, requestStorage,
  };
});
