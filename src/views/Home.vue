<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useRecordsStore } from '../stores/records.js';
import { useErrorsStore } from '../stores/errors.js';
import { useSettingsStore } from '../stores/settings.js';
import { useStatsStore } from '../stores/stats.js';
import LucideIcon from '../components/common/LucideIcon.vue';
import { formatDate } from '../utils/format.js';
import { estimateReviewMinutes } from '../services/sm2.js';

const router = useRouter();
const recordsStore = useRecordsStore();
const errorsStore = useErrorsStore();
const settingsStore = useSettingsStore();
const statsStore = useStatsStore();

const showRecordSheet = ref(false);
const showBatchSheet = ref(false);
const newRecord = ref({
  subjectId: '',
  type: '',
  isCorrect: true,
  timeSpent: 60,
  source: '',
  errorTags: [],
  note: '',
});

const todayDate = computed(() => {
  const d = new Date();
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
});

const weekProgress = computed(() => {
  const goal = settingsStore.dailyGoal * 7;
  const done = statsStore.overview.weekCount || 0;
  const pct = Math.min(100, Math.round((done / goal) * 100));
  return { done, goal, pct };
});

const timeQuickOptions = [30, 60, 90, 120];

const subjects = ref([]);
const questionTypes = ref([]);

onMounted(async () => {
  await Promise.all([
    recordsStore.fetchTodayStats(),
    errorsStore.fetchTodayDue(),
    statsStore.fetchOverview(),
    loadSubjects(),
  ]);
});

async function loadSubjects() {
  const { db } = await import('../db/index.js');
  subjects.value = await db.subjects.toArray();
}

function onSubjectChange() {
  const { QUESTION_TYPES } = __import__('./db/schema.js');
  // 动态加载题型
  import('../db/schema.js').then(({ QUESTION_TYPES }) => {
    questionTypes.value = QUESTION_TYPES[newRecord.value.subjectId] || [];
  });
}

function toggleErrorTag(tag) {
  const tags = newRecord.value.errorTags;
  const idx = tags.indexOf(tag);
  if (idx >= 0) tags.splice(idx, 1);
  else tags.push(tag);
}

async function submitRecord() {
  if (!newRecord.value.subjectId) return;
  await recordsStore.addRecord({
    questionId: `q_${Date.now()}`,
    subjectId: newRecord.value.subjectId,
    type: newRecord.value.type,
    isCorrect: newRecord.value.isCorrect,
    timeSpent: newRecord.value.timeSpent,
    source: newRecord.value.source,
    errorTags: newRecord.value.isCorrect ? [] : newRecord.value.errorTags,
    note: newRecord.value.note,
  });
  showRecordSheet.value = false;
  resetForm();
  // 刷新数据
  await Promise.all([
    recordsStore.fetchTodayStats(),
    errorsStore.fetchTodayDue(),
    statsStore.fetchOverview(),
  ]);
}

function resetForm() {
  newRecord.value = {
    subjectId: '',
    type: '',
    isCorrect: true,
    timeSpent: 60,
    source: '',
    errorTags: [],
    note: '',
  };
  questionTypes.value = [];
}

function goReview() {
  router.push('/review/all');
}

function goStats() {
  router.push('/stats');
}

function goErrors() {
  router.push('/errors');
}
</script>

<template>
  <div class="page">
    <!-- 导航栏 -->
    <div class="nav-bar">
      <div>
        <div class="nav-bar-title">今日备考</div>
        <div class="nav-bar-subtitle">{{ todayDate }}</div>
      </div>
    </div>

    <!-- 今日待复习卡片 -->
    <div class="card" style="background: var(--accent); color: white;" @click="goReview">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-size: 14px; opacity: 0.9;">待复习错题</div>
          <div style="font-size: 42px; font-weight: 700; margin: 4px 0;">
            {{ errorsStore.todayDueCount }}
          </div>
          <div style="font-size: 14px; opacity: 0.85;">
            预计用时 {{ estimateReviewMinutes(errorsStore.todayDueCount) }} 分钟
          </div>
        </div>
        <LucideIcon name="ChevronRight" :size="28" style="opacity: 0.6;" />
      </div>
    </div>

    <!-- 今日做题概览 -->
    <div class="card">
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <div style="font-size: 14px; color: var(--muted); margin-bottom: 4px;">今日做题</div>
          <div style="font-size: 28px; font-weight: 700;">
            {{ recordsStore.todayStats.totalCount || 0 }}
            <span style="font-size: 14px; font-weight: 400; color: var(--muted);">题</span>
          </div>
          <div style="margin-top: 8px;">
            <span style="font-size: 15px; font-weight: 600;">
              正确率 {{ recordsStore.todayCorrectRate }}%
            </span>
            <span v-if="statsStore.overview.correctRateTrend !== 0"
                  :style="{ color: statsStore.overview.correctRateTrend > 0 ? 'var(--success)' : 'var(--danger)', fontSize: '14px', marginLeft: '8px' }">
              {{ statsStore.overview.correctRateTrend > 0 ? '↑' : '↓' }}{{ Math.abs(statsStore.overview.correctRateTrend) }}%
            </span>
          </div>
        </div>
        <button class="btn btn-primary" @click="showRecordSheet = true">
          <LucideIcon name="Plus" :size="18" /> 添加
        </button>
      </div>
    </div>

    <!-- 本周进度 -->
    <div class="card">
      <div style="font-size: 14px; color: var(--muted); margin-bottom: 8px;">本周进度</div>
      <div class="progress-bar">
        <div class="progress-bar-fill" :style="{ width: weekProgress.pct + '%' }"></div>
      </div>
      <div style="display: flex; justify-content: space-between; margin-top: 6px; font-size: 13px; color: var(--muted);">
        <span>{{ weekProgress.done }} / {{ weekProgress.goal }} 题</span>
        <span>{{ weekProgress.pct }}%</span>
      </div>
    </div>

    <!-- 快速操作区 -->
    <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 8px; margin-top: 4px;">
      <button class="btn btn-ghost" style="flex-direction: column; height: 72px; border-radius: var(--radius-md); background: var(--bg2); box-shadow: var(--card-shadow);" @click="showBatchSheet = true">
        <LucideIcon name="Edit" :size="22" />
        <span style="font-size: 12px; margin-top: 2px;">批量录入</span>
      </button>
      <button class="btn btn-ghost" style="flex-direction: column; height: 72px; border-radius: var(--radius-md); background: var(--bg2); box-shadow: var(--card-shadow);" @click="goStats">
        <LucideIcon name="ClipboardList" :size="22" />
        <span style="font-size: 12px; margin-top: 2px;">模考复盘</span>
      </button>
      <button class="btn btn-ghost" style="flex-direction: column; height: 72px; border-radius: var(--radius-md); background: var(--bg2); box-shadow: var(--card-shadow);" @click="goStats">
        <LucideIcon name="Bot" :size="22" />
        <span style="font-size: 12px; margin-top: 2px;">AI 分析</span>
      </button>
      <button class="btn btn-ghost" style="flex-direction: column; height: 72px; border-radius: var(--radius-md); background: var(--bg2); box-shadow: var(--card-shadow);" @click="$router.push('/settings')">
        <LucideIcon name="Download" :size="22" />
        <span style="font-size: 12px; margin-top: 2px;">导出数据</span>
      </button>
    </div>

    <!-- 添加记录 Sheet -->
    <Teleport to="body">
      <div v-if="showRecordSheet" class="sheet-overlay" @click="showRecordSheet = false"></div>
      <div v-if="showRecordSheet" class="sheet">
        <div class="sheet-handle"></div>
        <h3 style="margin-bottom: 16px;">添加做题记录</h3>

        <div class="form-group">
          <label class="form-label">科目</label>
          <div class="segmented-control" style="flex-wrap: wrap; gap: 4px;">
            <button
              v-for="sub in subjects"
              :key="sub.id"
              class="seg-item"
              :class="{ active: newRecord.subjectId === sub.id }"
              @click="newRecord.subjectId = sub.id; onSubjectChange()"
              style="padding: 6px 10px; font-size: 12px;"
            >
              {{ sub.name }}
            </button>
          </div>
        </div>

        <div class="form-group" v-if="questionTypes.length">
          <label class="form-label">题型</label>
          <div class="segmented-control" style="flex-wrap: wrap; gap: 4px;">
            <button
              v-for="t in questionTypes"
              :key="t"
              class="seg-item"
              :class="{ active: newRecord.type === t }"
              @click="newRecord.type = t"
              style="padding: 6px 10px; font-size: 12px;"
            >
              {{ t }}
            </button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">正确性</label>
          <div class="segmented-control">
            <button
              class="seg-item" :class="{ active: newRecord.isCorrect }"
              @click="newRecord.isCorrect = true"
            ><LucideIcon name="Check" :size="14" /> 正确</button>
            <button
              class="seg-item" :class="{ active: !newRecord.isCorrect }"
              @click="newRecord.isCorrect = false"
            ><LucideIcon name="X" :size="14" /> 错误</button>
          </div>
        </div>

        <div class="form-group" v-if="!newRecord.isCorrect">
          <label class="form-label">错因标签</label>
          <div style="display: flex; flex-wrap: wrap; gap: 6px;">
            <button
              v-for="et in [{ id: 'calculation', label: '计算错误', cls: 'chip-error' },
                            { id: 'examination', label: '审题偏差', cls: 'chip-warning' },
                            { id: 'concept', label: '概念模糊', cls: 'chip-purple' },
                            { id: 'step', label: '步骤遗漏', cls: '' },
                            { id: 'time', label: '时间不足', cls: '' }]"
              :key="et.id"
              class="chip"
              :class="[et.cls, { 'chip-success': newRecord.errorTags.includes(et.id) }]"
              @click="toggleErrorTag(et.id)"
              :style="{ background: newRecord.errorTags.includes(et.id) ? 'var(--accent)' : '', color: newRecord.errorTags.includes(et.id) ? 'white' : '' }"
            >
              {{ et.label }}
            </button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">用时</label>
          <div style="display: flex; gap: 6px; align-items: center;">
            <button
              v-for="t in timeQuickOptions"
              :key="t"
              class="chip"
              :style="{ background: newRecord.timeSpent === t ? 'var(--accent)' : '', color: newRecord.timeSpent === t ? 'white' : '' }"
              @click="newRecord.timeSpent = t"
            >{{ t }}s</button>
            <input type="number" v-model="newRecord.timeSpent" class="form-input" style="width: 70px; min-height: 36px;" min="0" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">来源（可选）</label>
          <input type="text" v-model="newRecord.source" class="form-input" placeholder="如：2026 国考真题第 35 题" />
        </div>

        <div style="display: flex; gap: 12px; margin-top: 20px;">
          <button class="btn btn-ghost" style="flex: 1;" @click="showRecordSheet = false">取消</button>
          <button class="btn btn-primary" style="flex: 2;" @click="submitRecord">提交</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
