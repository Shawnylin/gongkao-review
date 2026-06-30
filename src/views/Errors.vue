<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useErrorsStore } from '../stores/errors.js';
import db from '../db/index.js';
import LucideIcon from '../components/common/LucideIcon.vue';
import { formatDate, formatInterval } from '../utils/format.js';
import { getMasteryLevel, getMemoryHealth } from '../services/sm2.js';

const router = useRouter();
const errorsStore = useErrorsStore();

const errorList = ref([]);
const filterSubject = ref('all');
const sortBy = ref('nextReviewAt');
const loading = ref(false);
const subjects = ref([]);

const sortedErrors = computed(() => {
  const list = [...errorList.value];
  if (filterSubject.value !== 'all') {
    return list.filter(e => e.subjectId === filterSubject.value);
  }
  return list;
});

onMounted(async () => {
  loading.value = true;
  try {
    subjects.value = [{ id: 'all', name: '全部' }, ...(await db.subjects.toArray())];
    await errorsStore.fetchTodayDue();
    await loadErrors();
  } finally {
    loading.value = false;
  }
});

async function loadErrors() {
  const result = await errorsStore.queryErrors({ sortBy: sortBy.value, limit: 200 });
  // 补充题目信息
  const items = [];
  for (const rev of result.items) {
    const question = await db.questions.get(rev.questionId);
    const records = await db.records
      .where('questionId').equals(rev.questionId).toArray();
    const correctCount = records.filter(r => r.isCorrect).length;
    const totalCount = records.length;
    items.push({
      ...rev,
      question: question || { source: '', type: '' },
      correctRate: totalCount > 0 ? Math.round(correctCount / totalCount * 100) : 0,
      totalAttempts: totalCount,
      errorTags: [...new Set(records.filter(r => !r.isCorrect).flatMap(r => r.errorTags || []))],
    });
  }
  errorList.value = items;
}

function viewDetail(questionId) {
  router.push(`/error-detail/${questionId}`);
}

function getHealth(review) {
  return getMemoryHealth(review);
}

function getLevel(review) {
  return getMasteryLevel(review);
}

function getErrorLabel(tag) {
  const map = {
    calculation: '计算错误',
    examination: '审题偏差',
    concept: '概念模糊',
    step: '步骤遗漏',
    time: '时间不足',
  };
  return map[tag] || tag;
}

function getErrorChipClass(tag) {
  const map = {
    calculation: 'chip-error',
    examination: 'chip-warning',
    concept: 'chip-purple',
    step: '',
    time: 'chip-warning',
  };
  return map[tag] || '';
}

// 模拟 sparkline (最近 5 次正确/错误)
function getSparkline(questionId) {
  return '/'; // 简化版，实际使用 SVG
}
</script>

<template>
  <div class="page">
    <div class="nav-bar">
      <div class="nav-bar-title">错题本</div>
      <button class="btn btn-ghost btn-sm" @click="loadErrors">
        <LucideIcon name="RefreshCw" :size="18" />
      </button>
    </div>

    <!-- 筛选栏 -->
    <div style="overflow-x: auto; white-space: nowrap; padding: 4px 0 12px; -webkit-overflow-scrolling: touch;">
      <button
        v-for="sub in subjects"
        :key="sub.id"
        class="chip"
        :style="{
          marginRight: '6px',
          background: filterSubject === sub.id ? 'var(--accent)' : '',
          color: filterSubject === sub.id ? 'white' : '',
        }"
        @click="filterSubject = sub.id"
      >
        {{ sub.name }}
      </button>
    </div>

    <!-- 排序 -->
    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px; font-size: 13px; color: var(--muted);">
      <span>排序:</span>
      <select v-model="sortBy" @change="loadErrors" class="form-input" style="width: auto; min-height: 32px; font-size: 13px;">
        <option value="nextReviewAt">下次复习时间</option>
        <option value="repetitionCount">错误次数</option>
        <option value="lastReviewedAt">最近添加</option>
      </select>
    </div>

    <!-- 今日待复习提示 -->
    <div v-if="errorsStore.todayDueCount > 0" class="card" style="background: rgba(0,122,255,0.06); border: 1px solid var(--accent); cursor: pointer;" @click="router.push('/review/all')">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-weight: 600;">今日待复习 {{ errorsStore.todayDueCount }} 题</div>
          <div style="font-size: 13px; color: var(--muted);">预计 {{ errorsStore.todayDueMinutes }} 分钟</div>
        </div>
        <span style="color: var(--accent); display: flex; align-items: center; gap: 4px;">开始 <LucideIcon name="ChevronRight" :size="16" /></span>
      </div>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading" class="loading-spinner">
      <div class="spinner"></div>
    </div>

    <!-- 空状态 -->
    <div v-else-if="sortedErrors.length === 0" class="empty-state">
      <LucideIcon name="PartyPopper" :size="48" style="opacity: 0.5; margin-bottom: 12px;" />
      <div class="empty-state-text">
        还没有错题<br/>
        继续保持，或者先去做几道题吧
      </div>
    </div>

    <!-- 错题列表 -->
    <div v-else class="inset-group">
      <div
        v-for="error in sortedErrors"
        :key="error.id"
        class="list-item"
        @click="viewDetail(error.questionId)"
        style="flex-direction: column; align-items: stretch;"
      >
        <div style="display: flex; justify-content: space-between; align-items: flex-start; width: 100%;">
          <div style="flex: 1; min-width: 0;">
            <div style="font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              {{ error.question?.source || '未命名题目' }}
            </div>
            <div style="font-size: 12px; color: var(--muted); margin-top: 2px;">
              {{ error.question?.type || '' }}
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 18px; font-weight: 700;" :style="{ color: error.correctRate >= 60 ? 'var(--success)' : 'var(--danger)' }">
              {{ error.correctRate }}%
            </div>
            <div style="font-size: 11px; color: var(--muted);">{{ error.totalAttempts }}次</div>
          </div>
        </div>

        <!-- 错因标签 -->
        <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px;">
          <span
            v-for="tag in error.errorTags.slice(0, 3)"
            :key="tag"
            class="chip"
            :class="getErrorChipClass(tag)"
            style="font-size: 11px; padding: 2px 8px;"
          >
            {{ getErrorLabel(tag) }}
          </span>
        </div>

        <!-- 底部信息 -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px; font-size: 12px; color: var(--muted);">
          <div>
            掌握: {{ getLevel(error) }}
          </div>
          <div :style="{ color: getHealth(error) < 30 ? 'var(--danger)' : '' }">
            {{ new Date(error.nextReviewAt) > new Date() ? '还有 ' + formatInterval(Math.ceil((error.nextReviewAt - Date.now()) / 86400000)) : '已逾期' }}
          </div>
        </div>

        <!-- 健康度条 -->
        <div class="progress-bar" style="margin-top: 6px;">
          <div class="progress-bar-fill" :style="{
            width: getHealth(error) + '%',
            background: getHealth(error) >= 60 ? 'var(--success)' : getHealth(error) >= 30 ? 'var(--warning)' : 'var(--danger)'
          }"></div>
        </div>
      </div>
    </div>
  </div>
</template>
