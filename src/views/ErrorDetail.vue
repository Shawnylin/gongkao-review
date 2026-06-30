<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import db from '../db/index.js';
import { useErrorsStore } from '../stores/errors.js';
import { useAIStore } from '../stores/ai.js';
import LucideIcon from '../components/common/LucideIcon.vue';
import { formatDate, formatDuration, formatPercent } from '../utils/format.js';
import { getMasteryLevel, getMemoryHealth } from '../services/sm2.js';

const route = useRoute();
const router = useRouter();
const errorsStore = useErrorsStore();
const aiStore = useAIStore();

const review = ref(null);
const question = ref(null);
const records = ref([]);
const loading = ref(true);
const showAI = ref(false);
const aiAnswer = ref('');

const questionId = computed(() => route.params.questionId);

const errorTags = computed(() =>
  [...new Set(records.value.filter(r => !r.isCorrect).flatMap(r => r.errorTags || []))]
);

const correctHistory = computed(() =>
  records.value.map(r => ({
    date: formatDate(r.createdAt, 'date'),
    isCorrect: r.isCorrect,
    timeSpent: r.timeSpent,
  })).reverse()
);

const correctRate = computed(() => {
  const total = records.value.length;
  const correct = records.value.filter(r => r.isCorrect).length;
  return total > 0 ? Math.round(correct / total * 100) : 0;
});

onMounted(async () => {
  try {
    review.value = await db.reviews
      .where('questionId').equals(questionId.value).first();
    question.value = await db.questions.get(questionId.value);
    records.value = await db.getQuestionHistory(questionId.value);
  } finally {
    loading.value = false;
  }
});

async function askAI() {
  showAI.value = true;
  aiAnswer.value = '';
  const context = {
    question: question.value?.source || '未录入题目',
    subject: question.value?.subjectId || '',
    type: question.value?.type || '',
    userAnswer: records.value[0]?.userAnswer || '',
    correctAnswer: '正确选项',
    isCorrect: false,
    errorTags: errorTags.value,
  };
  aiStore.explainWithAI(context);
}

watch(() => aiStore.streamContent, (val) => {
  aiAnswer.value = val;
});

const health = computed(() => review.value ? getMemoryHealth(review.value) : 0);
const level = computed(() => review.value ? getMasteryLevel(review.value) : '未知');

async function markMastered() {
  await errorsStore.markAsMastered(questionId.value);
  router.push('/errors');
}
</script>

<template>
  <div class="page">
    <div class="nav-bar" style="position: relative;">
      <button class="btn btn-ghost" @click="router.back()"><LucideIcon name="ChevronLeft" :size="18" /> 返回</button>
      <div class="nav-bar-title" style="font-size: 17px;">错题详情</div>
      <div></div>
    </div>

    <div v-if="loading" class="loading-spinner">
      <div class="spinner"></div>
    </div>

    <template v-else-if="review">
      <!-- 题目信息 -->
      <div class="card">
        <div style="display: flex; gap: 8px; margin-bottom: 8px;">
          <span class="chip chip-purple">{{ question?.subjectId || '未知' }}</span>
          <span class="chip chip-warning">{{ question?.type || '未知' }}</span>
        </div>
        <div style="font-size: 16px; line-height: 1.6; margin-bottom: 12px;">
          {{ question?.source || '未录入题目标题' }}
        </div>
        <div style="font-size: 14px; color: var(--muted);" v-if="question?.difficulty">
          难度: {{ question.difficulty === 3 ? '困难' : question.difficulty === 2 ? '中等' : '简单' }}
        </div>
      </div>

      <!-- 统计概览 -->
      <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-bottom: 16px;">
        <div class="card" style="margin: 0; text-align: center;">
          <div style="font-size: 24px; font-weight: 700;" :style="{ color: correctRate >= 60 ? 'var(--success)' : 'var(--danger)' }">
            {{ correctRate }}%
          </div>
          <div style="font-size: 12px; color: var(--muted);">正确率</div>
        </div>
        <div class="card" style="margin: 0; text-align: center;">
          <div style="font-size: 24px; font-weight: 700;">{{ records.length }}</div>
          <div style="font-size: 12px; color: var(--muted);">做题次数</div>
        </div>
        <div class="card" style="margin: 0; text-align: center;">
          <div style="font-size: 24px; font-weight: 700;">{{ review.repetitionCount || 0 }}</div>
          <div style="font-size: 12px; color: var(--muted);">复习次数</div>
        </div>
      </div>

      <!-- 记忆状态 -->
      <div class="card" style="margin-bottom: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <div style="font-size: 16px; font-weight: 600;">记忆状态</div>
          <span class="chip" :class="{
            'chip-success': health >= 60,
            'chip-warning': health >= 30 && health < 60,
            'chip-error': health < 30,
          }">{{ level }}</span>
        </div>

        <div style="margin-bottom: 8px;">
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px;">
            <span>记忆健康度</span>
            <span :style="{ color: health >= 60 ? 'var(--success)' : health >= 30 ? 'var(--warning)' : 'var(--danger)' }">{{ health }}%</span>
          </div>
          <div class="progress-bar">
            <div class="progress-bar-fill" :style="{
              width: health + '%',
              background: health >= 60 ? 'var(--success)' : health >= 30 ? 'var(--warning)' : 'var(--danger)'
            }"></div>
          </div>
        </div>

        <div style="font-size: 13px; color: var(--muted);">
          <div>难度系数: {{ review.easeFactor?.toFixed(2) || 2.50 }}</div>
          <div>当前间隔: {{ review.interval || 0 }} 天</div>
          <div>下次复习: {{ review.nextReviewAt ? formatDate(review.nextReviewAt, 'date') : '—' }}</div>
        </div>
      </div>

      <!-- 错因标签 -->
      <div class="card" v-if="errorTags.length">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">错因分析</div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
          <span v-for="tag in errorTags" :key="tag" class="chip chip-error">{{ tag }}</span>
        </div>
      </div>

      <!-- 做题历史时间线 -->
      <div class="card">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 12px;">做题历史</div>
        <div v-if="correctHistory.length === 0" style="font-size: 14px; color: var(--muted);">暂无做题记录</div>
        <div v-for="(record, i) in correctHistory" :key="i"
          style="display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 0.5px solid var(--rule);"
        >
          <div :style="{
            width: '32px', height: '32px', borderRadius: '50%',
            background: record.isCorrect ? 'rgba(52,199,89,0.15)' : 'rgba(255,59,48,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '16px',
          }">
            <LucideIcon :name="record.isCorrect ? 'Check' : 'X'" :size="16" :color="record.isCorrect ? 'var(--success)' : 'var(--danger)'" />
          </div>
          <div style="flex: 1;">
            <div style="font-size: 14px;">{{ record.isCorrect ? '正确' : '错误' }}</div>
            <div style="font-size: 12px; color: var(--muted);">{{ record.date }}</div>
          </div>
          <div style="font-size: 13px; color: var(--muted);">
            {{ formatDuration(record.timeSpent) }}
          </div>
        </div>
      </div>

      <!-- AI 解析 -->
      <div class="card" style="margin-bottom: 80px;">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">AI 解析</div>
        <button v-if="!showAI" class="btn btn-primary btn-full" @click="askAI"><LucideIcon name="Bot" :size="18" /> 问 AI 这道题</button>
        <div v-if="showAI" style="font-size: 14px; line-height: 1.7; white-space: pre-wrap;">
          <div v-if="aiStore.loading || aiStore.streaming">
            <div class="loading-spinner" style="padding: 12px;">
              <div class="spinner"></div>
            </div>
          </div>
          <div v-html="aiAnswer"></div>
        </div>
      </div>

      <!-- 底部操作按钮 -->
      <div style="position: fixed; bottom: var(--tab-bar-total-height); left: 0; right: 0; padding: 8px 16px; padding-bottom: max(var(--safe-bottom), 8px); background: var(--bg); display: flex; gap: 12px;">
        <button class="btn btn-ghost" style="flex: 1; border: 1px solid var(--rule);" @click="router.back()">返回</button>
        <button class="btn btn-primary" style="flex: 1;" @click="markMastered"><LucideIcon name="Sparkles" :size="16" /> 标记已掌握</button>
      </div>
    </template>

    <div v-else class="empty-state">
      <LucideIcon name="Search" :size="48" style="opacity: 0.5; margin-bottom: 8px;" />
      <div class="empty-state-text">未找到该错题信息</div>
    </div>
  </div>
</template>
