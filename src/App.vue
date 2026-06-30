<script setup>
import { onMounted, h } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import * as LucideIcons from 'lucide-vue-next';
import db from './db/index.js';
import { useSettingsStore } from './stores/settings.js';
import { TAB_ITEMS } from './router/index.js';

const router = useRouter();
const route = useRoute();
const settingsStore = useSettingsStore();

/** Lucide 图标组件映射表 */
const iconComponents = {
  Home: LucideIcons.Home,
  BarChart3: LucideIcons.BarChart3,
  BookOpen: LucideIcons.BookOpen,
  Bot: LucideIcons.Bot,
  Settings: LucideIcons.Settings,
};

function getIcon(name) {
  return iconComponents[name] || LucideIcons.HelpCircle;
}

onMounted(async () => {
  await db.initializeDefaults();
  await settingsStore.loadSettings();
  document.documentElement.style.setProperty('--safe-top', 'env(safe-area-inset-top, 0px)');

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (settingsStore.darkMode === 'system') {
      // 主题自动切换由 CSS 处理
    }
  });
});

function isActive(path) {
  return route.path.startsWith(path);
}

function navigate(path) {
  router.push(path);
}
</script>

<template>
  <div class="app-container">
    <router-view v-slot="{ Component }">
      <transition name="page-slide" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>

    <nav class="tab-bar" role="tablist" aria-label="主导航">
      <button
        v-for="tab in TAB_ITEMS"
        :key="tab.path"
        class="tab-item"
        :class="{ active: isActive(tab.path) }"
        @click="navigate(tab.path)"
        :aria-current="isActive(tab.path) ? 'page' : undefined"
        role="tab"
      >
        <component :is="getIcon(tab.icon)" class="tab-icon" />
        <span class="tab-label">{{ tab.label }}</span>
      </button>
    </nav>
  </div>
</template>

<style scoped>
.page-slide-enter-active,
.page-slide-leave-active {
  transition: transform 0.25s ease-in-out, opacity 0.2s ease-in-out;
}
.page-slide-enter-from {
  transform: translateX(30px);
  opacity: 0;
}
.page-slide-leave-to {
  transform: translateX(-30px);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .page-slide-enter-active,
  .page-slide-leave-active {
    transition: none;
  }
  .page-slide-enter-from,
  .page-slide-leave-to {
    transform: none;
    opacity: 1;
  }
}
</style>
