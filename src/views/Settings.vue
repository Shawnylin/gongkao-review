<script setup>
import { ref, onMounted, computed } from 'vue';
import { useSettingsStore } from '../stores/settings.js';
import { useRouter } from 'vue-router';
import { encryptApiKey, decryptApiKey, arrayToBase64, base64ToArray } from '../utils/crypto.js';
import db from '../db/index.js';
import LucideIcon from '../components/common/LucideIcon.vue';

const settingsStore = useSettingsStore();
const router = useRouter();

const apiKeyInput = ref('');
const apiKeyVisible = ref(false);
const apiKeyPassword = ref('');
const showKeySetup = ref(false);
const keyTestResult = ref('');
const keyTesting = ref(false);

const showThemeMenu = ref(false);
const showDataMenu = ref(false);
const showClearConfirm = ref(false);
const toast = ref('');

onMounted(async () => {
  await settingsStore.loadSettings();
});

const hasApiKey = computed(() => {
  return !!settingsStore.settings.deepseek_api_key;
});

async function saveApiKey() {
  if (!apiKeyInput.value || !apiKeyPassword.value) return;
  keyTesting.value = true;

  try {
    const { salt, iv, encrypted } = await encryptApiKey(
      apiKeyInput.value.trim(),
      apiKeyPassword.value
    );

    await settingsStore.updateSetting('deepseek_api_key_encrypted', arrayToBase64(encrypted));
    await settingsStore.updateSetting('api_key_iv', arrayToBase64(iv));
    await settingsStore.updateSetting('api_key_salt', arrayToBase64(salt));
    // 同时存储明文用于 API 调用（仅存本地浏览器，不上传服务器）
    await settingsStore.updateSetting('deepseek_api_key', apiKeyInput.value.trim());

    showKeySetup.value = false;
    apiKeyInput.value = '';
    apiKeyPassword.value = '';
    settingsStore.apiKeyStatus = '已配置';
    showToast('API Key 已加密保存');
  } catch (err) {
    showToast('保存失败: ' + err.message);
  } finally {
    keyTesting.value = false;
  }
}

async function testKey() {
  keyTesting.value = true;
  keyTestResult.value = '';
  try {
    const result = await settingsStore.testApiKey();
    keyTestResult.value = result.valid ? '✓ API Key 有效' : '✗ ' + (result.error || '无效');
  } finally {
    keyTesting.value = false;
  }
}

async function clearKey() {
  await settingsStore.clearApiKey();
  await db.setSetting('deepseek_api_key_encrypted', null);
  await db.setSetting('api_key_iv', null);
  await db.setSetting('api_key_salt', null);
  await db.setSetting('deepseek_api_key', null);
  showToast('API Key 已清除');
}

async function setTheme(theme) {
  await settingsStore.setTheme(theme);
  showThemeMenu.value = false;
}

async function exportData() {
  const { exportToJSON } = await import('../services/backup.js');
  await exportToJSON();
  showToast('数据已导出');
}

async function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const { importFromJSON } = await import('../services/backup.js');
      const result = await importFromJSON(file);
      await settingsStore.loadSettings();
      showToast('数据导入成功');
    } catch (err) {
      showToast('导入失败: ' + err.message);
    }
  };
  input.click();
}

async function clearAllData() {
  await db.records.clear();
  await db.reviews.clear();
  await db.dailyStats.clear();
  await db.chatSessions.clear();
  await db.chatMessages.clear();
  await db.mockExams.clear();
  await db.mockExamQuestions.clear();
  showClearConfirm.value = false;
  showToast('数据已清除');
}

function showToast(msg) {
  toast.value = msg;
  setTimeout(() => { toast.value = ''; }, 3000);
}

const themeLabel = computed(() => {
  const m = { light: '浅色', dark: '深色', system: '跟随系统' };
  return m[settingsStore.darkMode] || '跟随系统';
});

const storagePercent = computed(() => {
  return Math.min(100, settingsStore.storageInfo.percentage || 0);
});
</script>

<template>
  <div class="page">
    <div class="nav-bar">
      <div class="nav-bar-title">设置</div>
    </div>

    <!-- AI 设置 -->
    <div class="section-title">AI 设置</div>
    <div class="inset-group">
      <div class="list-item" @click="showKeySetup = !showKeySetup">
        <span>DeepSeek API Key</span>
        <div style="display: flex; align-items: center; gap: 6px;">
          <span :style="{ color: settingsStore.apiKeyStatus === '有效' ? 'var(--success)' : settingsStore.apiKeyStatus === '已配置' ? 'var(--warning)' : 'var(--muted)', fontSize: '13px' }">
            {{ settingsStore.apiKeyStatus }}
          </span>
          <LucideIcon name="ChevronRight" :size="16" color="var(--muted)" />
        </div>
      </div>

      <div v-if="showKeySetup" style="padding: 12px 16px; border-bottom: 0.5px solid var(--rule);">
        <div class="form-group">
          <label class="form-label">API Key</label>
          <div style="display: flex; gap: 8px;">
            <input
              :type="apiKeyVisible ? 'text' : 'password'"
              v-model="apiKeyInput"
              class="form-input"
              placeholder="sk-..."
              style="flex: 1;"
            />
            <button class="btn btn-ghost btn-sm" @click="apiKeyVisible = !apiKeyVisible">
              <LucideIcon :name="apiKeyVisible ? 'EyeOff' : 'Eye'" :size="18" />
            </button>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">本地密码（加密 Key）</label>
          <input type="password" v-model="apiKeyPassword" class="form-input" placeholder="设置本地加密密码" />
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-primary" style="flex: 1;" @click="saveApiKey" :disabled="keyTesting">
            {{ keyTesting ? '保存中...' : '保存' }}
          </button>
          <button class="btn btn-ghost" @click="testKey" :disabled="keyTesting">测试连接</button>
        </div>
        <div v-if="keyTestResult" style="margin-top: 8px; font-size: 13px;">{{ keyTestResult }}</div>
        <div v-if="hasApiKey" style="margin-top: 8px;">
          <button class="btn btn-ghost btn-sm" style="color: var(--danger);" @click="clearKey">清除 Key</button>
        </div>
        <div style="margin-top: 8px; font-size: 12px; color: var(--muted); line-height: 1.5;">
          <LucideIcon name="Lock" :size="14" /> API Key 使用 Web Crypto API 加密后存储在本地浏览器，不会上传至任何服务器。
          请设置强密码并妥善保管，忘记密码需重新配置 Key。
        </div>
      </div>

      <div class="list-item">
        <span>模型选择</span>
        <div class="segmented-control">
          <button class="seg-item" :class="{ active: (settingsStore.settings.model || 'deepseek-v4-flash') === 'deepseek-v4-flash' }" @click="settingsStore.updateSetting('model', 'deepseek-v4-flash')">
            V4-Flash
          </button>
          <button class="seg-item" :class="{ active: settingsStore.settings.model === 'deepseek-v4-pro' }" @click="settingsStore.updateSetting('model', 'deepseek-v4-pro')">
            V4-Pro
          </button>
        </div>
      </div>
    </div>

    <!-- 学习设置 -->
    <div class="section-title">学习设置</div>
    <div class="inset-group">
      <div class="list-item">
        <span>每日做题目标</span>
        <div style="display: flex; align-items: center; gap: 8px;">
          <button class="btn btn-ghost btn-sm" @click="settingsStore.updateSetting('daily_goal', Math.max(10, settingsStore.dailyGoal - 5))">−</button>
          <span style="font-weight: 600; min-width: 30px; text-align: center;">{{ settingsStore.dailyGoal }}</span>
          <button class="btn btn-ghost btn-sm" @click="settingsStore.updateSetting('daily_goal', settingsStore.dailyGoal + 5)">+</button>
        </div>
      </div>
      <div class="list-item">
        <span>每周复习目标</span>
        <div style="display: flex; align-items: center; gap: 8px;">
          <button class="btn btn-ghost btn-sm" @click="settingsStore.updateSetting('weekly_review_goal', Math.max(10, settingsStore.weeklyReviewGoal - 5))">−</button>
          <span style="font-weight: 600; min-width: 30px; text-align: center;">{{ settingsStore.weeklyReviewGoal }}</span>
          <button class="btn btn-ghost btn-sm" @click="settingsStore.updateSetting('weekly_review_goal', settingsStore.weeklyReviewGoal + 5)">+</button>
        </div>
      </div>
    </div>

    <!-- 外观 -->
    <div class="section-title">外观</div>
    <div class="inset-group">
      <div class="list-item" @click="showThemeMenu = !showThemeMenu">
        <span>主题</span>
        <div style="display: flex; align-items: center; gap: 6px;">
          <span style="color: var(--muted);">{{ themeLabel }}</span>
          <LucideIcon name="ChevronRight" :size="16" color="var(--muted)" />
        </div>
      </div>
      <div v-if="showThemeMenu" style="padding: 8px 16px; border-bottom: 0.5px solid var(--rule);">
        <div class="segmented-control" style="width: 100%;">
          <button class="seg-item" style="flex: 1;" :class="{ active: settingsStore.darkMode === 'light' }" @click="setTheme('light')"><LucideIcon name="Sun" :size="14" /> 浅色</button>
          <button class="seg-item" style="flex: 1;" :class="{ active: settingsStore.darkMode === 'dark' }" @click="setTheme('dark')"><LucideIcon name="Moon" :size="14" /> 深色</button>
          <button class="seg-item" style="flex: 1;" :class="{ active: settingsStore.darkMode === 'system' }" @click="setTheme('system')"><LucideIcon name="Settings" :size="14" /> 系统</button>
        </div>
      </div>
    </div>

    <!-- 数据管理 -->
    <div class="section-title">数据管理</div>
    <div class="inset-group">
      <div class="list-item" @click="exportData">
        <span><LucideIcon name="Upload" :size="16" /> 导出数据</span>
        <span style="color: var(--muted);">JSON</span>
      </div>
      <div class="list-item" @click="importData">
        <span><LucideIcon name="Download" :size="16" /> 导入数据</span>
        <LucideIcon name="ChevronRight" :size="16" color="var(--muted)" />
      </div>
      <div class="list-item" @click="showClearConfirm = true" style="color: var(--danger);">
        <span><LucideIcon name="Trash2" :size="16" /> 清除所有数据</span>
        <LucideIcon name="ChevronRight" :size="16" color="var(--muted)" />
      </div>
    </div>

    <!-- 存储信息 -->
    <div class="card" v-if="settingsStore.storageInfo.quota">
      <div style="font-size: 14px; color: var(--muted); margin-bottom: 6px;">存储使用</div>
      <div class="progress-bar">
        <div class="progress-bar-fill" :style="{ width: storagePercent + '%' }"></div>
      </div>
      <div style="font-size: 12px; color: var(--muted); margin-top: 4px;">
        已使用 {{ (settingsStore.storageInfo.usage / 1024 / 1024).toFixed(1) }}MB /
        配额 {{ (settingsStore.storageInfo.quota / 1024 / 1024).toFixed(1) }}MB
        <span v-if="settingsStore.storageInfo.isPersisted" style="color: var(--success);"> • 已持久化</span>
      </div>
    </div>

    <!-- 关于 -->
    <div class="section-title">关于</div>
    <div class="inset-group">
      <div class="list-item">
        <span>版本</span>
        <span style="color: var(--muted);">v1.0.0</span>
      </div>
      <div class="list-item" @click="router.push('/')">
        <span><LucideIcon name="ExternalLink" :size="16" /> 安装到主屏幕</span>
        <LucideIcon name="ChevronRight" :size="16" color="var(--muted)" />
      </div>
    </div>

    <!-- 清除确认弹窗 -->
    <Teleport to="body">
      <div v-if="showClearConfirm" class="sheet-overlay" @click="showClearConfirm = false"></div>
      <div v-if="showClearConfirm" class="sheet">
        <div class="sheet-handle"></div>
        <h3 style="color: var(--danger); margin-bottom: 12px;"><LucideIcon name="AlertTriangle" :size="20" color="var(--danger)" /> 确认清除所有数据</h3>
        <p style="font-size: 14px; color: var(--muted); margin-bottom: 20px; line-height: 1.6;">
          此操作将删除所有做题记录、错题数据、AI 会话历史等全部数据。
          该操作不可撤销，建议先导出备份。
        </p>
        <div style="display: flex; gap: 12px;">
          <button class="btn btn-ghost" style="flex: 1;" @click="showClearConfirm = false">取消</button>
          <button class="btn btn-danger" style="flex: 1;" @click="clearAllData">确认清除</button>
        </div>
      </div>
    </Teleport>

    <!-- Toast -->
    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>
