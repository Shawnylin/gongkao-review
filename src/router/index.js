/**
 * 路由配置
 */
import { createRouter, createWebHashHistory } from 'vue-router';

const routes = [
  {
    path: '/',
    redirect: '/home',
  },
  {
    path: '/home',
    name: 'Home',
    component: () => import('../views/Home.vue'),
    meta: { title: '今日备考', icon: '🏠' },
  },
  {
    path: '/stats',
    name: 'Stats',
    component: () => import('../views/Stats.vue'),
    meta: { title: '数据统计', icon: '📊' },
  },
  {
    path: '/errors',
    name: 'Errors',
    component: () => import('../views/Errors.vue'),
    meta: { title: '错题本', icon: '📕' },
  },
  {
    path: '/ai',
    name: 'AIChat',
    component: () => import('../views/AIChat.vue'),
    meta: { title: 'AI 助手', icon: '🤖' },
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('../views/Settings.vue'),
    meta: { title: '设置', icon: '⚙️' },
  },
  {
    path: '/review/:questionId',
    name: 'Review',
    component: () => import('../views/ReviewMode.vue'),
    meta: { title: '间隔重复' },
  },
  {
    path: '/error-detail/:questionId',
    name: 'ErrorDetail',
    component: () => import('../views/ErrorDetail.vue'),
    meta: { title: '错题详情' },
  },
];

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

/**
 * Tab 图标名称映射（供 App.vue 使用 Lucide 组件渲染）
 * 可用图标: Home, BarChart3, BookOpen, Bot, Settings
 */
export const TAB_ITEMS = [
  { path: '/home',     label: '首页',   icon: 'Home' },
  { path: '/stats',    label: '统计',   icon: 'BarChart3' },
  { path: '/errors',   label: '错题本', icon: 'BookOpen' },
  { path: '/ai',       label: 'AI',     icon: 'Bot' },
  { path: '/settings', label: '设置',   icon: 'Settings' },
];
