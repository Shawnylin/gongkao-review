<script setup>
import { ref, onMounted, computed } from 'vue';
import { useStatsStore } from '../stores/stats.js';
import { useRouter } from 'vue-router';
import LucideIcon from '../components/common/LucideIcon.vue';

const router = useRouter();
const statsStore = useStatsStore();
const timeRange = ref(7);
const showChartDetail = ref(false);

onMounted(async () => {
  await statsStore.fetchAll(timeRange.value);
});

const accuracyChartData = computed(() => {
  const trend = statsStore.accuracyTrend;
  return {
    labels: trend.map(t => t.date.slice(5)),
    rates: trend.map(t => t.rate),
    counts: trend.map(t => t.count),
  };
});

const masterChartData = computed(() => {
  return statsStore.moduleMastery.map(m => ({
    label: m.subject,
    rate: m.rate,
    target: m.target,
  }));
});

const weakPoints = computed(() =>
  statsStore.knowledgeRanking.filter(k => k.isWeak)
);

async function onTimeRangeChange(days) {
  timeRange.value = days;
  await statsStore.fetchAll(days);
}

const aiOutput = ref('');
const aiExpanded = ref(false);

async function runAI() {
  aiExpanded.value = true;
  aiOutput.value = '';
  await statsStore.runAIAnalysis((token) => {
    aiOutput.value += token;
  });
}
</script>

<template>
  <div class="page">
    <div class="nav-bar">
      <div class="nav-bar-title">数据统计</div>
      <div class="segmented-control">
        <button class="seg-item" :class="{ active: timeRange === 7 }" @click="onTimeRangeChange(7)">7天</button>
        <button class="seg-item" :class="{ active: timeRange === 30 }" @click="onTimeRangeChange(30)">30天</button>
        <button class="seg-item" :class="{ active: timeRange === 999 }" @click="onTimeRangeChange(999)">全部</button>
      </div>
    </div>

    <!-- 加载状态 -->
    <div v-if="statsStore.loading" class="loading-spinner">
      <div class="spinner"></div>
    </div>

    <template v-else>
      <!-- 指标卡片行 -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px;">
        <div class="card" style="margin: 0;">
          <div style="font-size: 12px; color: var(--muted); margin-bottom: 2px;">今日做题</div>
          <div style="font-size: 28px; font-weight: 700;">{{ statsStore.overview.todayCount || 0 }}</div>
        </div>
        <div class="card" style="margin: 0;">
          <div style="font-size: 12px; color: var(--muted); margin-bottom: 2px;">正确率</div>
          <div style="font-size: 28px; font-weight: 700;">
            {{ statsStore.overview.todayCorrectRate || 0 }}%
          </div>
        </div>
        <div class="card" style="margin: 0;">
          <div style="font-size: 12px; color: var(--muted); margin-bottom: 2px;">本周做题</div>
          <div style="font-size: 28px; font-weight: 700;">{{ statsStore.overview.weekCount || 0 }}</div>
        </div>
        <div class="card" style="margin: 0;">
          <div style="font-size: 12px; color: var(--muted); margin-bottom: 2px;">待复习</div>
          <div style="font-size: 28px; font-weight: 700;">{{ statsStore.overview.pendingReviewCount || 0 }}</div>
        </div>
      </div>

      <!-- 正确率趋势 -->
      <div class="card">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 12px;">正确率趋势</div>
        <div style="height: 200px; display: flex; align-items: flex-end; gap: 2px;">
          <div
            v-for="(item, i) in accuracyChartData.rates"
            :key="i"
            style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px;"
          >
            <div
              :style="{
                height: Math.max(4, item) + '%',
                width: '100%',
                background: item >= 60 ? 'var(--success)' : 'var(--danger)',
                borderRadius: '3px 3px 0 0',
                minHeight: item > 0 ? '4px' : '0',
                opacity: 0.8,
              }"
              :title="`${accuracyChartData.labels[i]}: ${item}% (${accuracyChartData.counts[i]}题)`"
            ></div>
            <span style="font-size: 9px; color: var(--muted); white-space: nowrap;">
              {{ accuracyChartData.labels[i] }}
            </span>
          </div>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 12px; color: var(--muted);">
          <span>正确率 (条柱高度)</span>
          <span v-if="accuracyChartData.rates.length">
            平均 {{ Math.round(accuracyChartData.rates.reduce((a, b) => a + b, 0) / accuracyChartData.rates.length) }}%
          </span>
        </div>
      </div>

      <!-- 模块掌握度雷达图 -->
      <div class="card">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 12px;">模块掌握度</div>
        <div>
          <div
            v-for="m in masterChartData"
            :key="m.label"
            style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;"
          >
            <div style="width: 64px; font-size: 13px; color: var(--muted);">{{ m.label }}</div>
            <div style="flex: 1; height: 8px; background: var(--rule); border-radius: 4px; overflow: hidden;">
              <div
                :style="{
                  width: m.rate + '%',
                  height: '100%',
                  background: m.rate >= m.target ? 'var(--success)' : m.rate >= 40 ? 'var(--warning)' : 'var(--danger)',
                  borderRadius: '4px',
                  transition: 'width 0.6s ease-out',
                }"
              ></div>
            </div>
            <div style="width: 40px; font-size: 13px; font-weight: 600; text-align: right;">{{ m.rate }}%</div>
          </div>
        </div>
        <div style="display: flex; gap: 16px; margin-top: 8px; font-size: 12px; color: var(--muted);">
          <span>■ 目标线 70%</span>
        </div>
      </div>

      <!-- 错因分布 -->
      <div class="card" v-if="statsStore.errorDistribution.length">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 12px;">错因分布</div>
        <div v-for="e in statsStore.errorDistribution" :key="e.name"
          style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
          <div :style="{ width: '12px', height: '12px', borderRadius: '50%', background: e.color, flexShrink: 0 }"></div>
          <div style="flex: 1; font-size: 14px;">{{ e.name }}</div>
          <div style="font-size: 14px; font-weight: 600;">{{ e.percentage }}%</div>
          <div style="font-size: 12px; color: var(--muted); width: 36px; text-align: right;">{{ e.value }}次</div>
        </div>
      </div>

      <!-- 薄弱知识点 -->
      <div class="card" v-if="weakPoints.length">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 12px; color: var(--danger);">
          <LucideIcon name="AlertTriangle" :size="18" color="var(--danger)" /> 薄弱知识点
        </div>
        <div v-for="w in weakPoints" :key="w.name"
          style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; padding: 6px 0; border-bottom: 0.5px solid var(--rule);">
          <span>{{ w.name }}</span>
          <span style="color: var(--danger); font-weight: 600;">{{ w.rate }}%</span>
        </div>
      </div>

      <!-- AI 复盘分析 -->
      <div class="card" style="margin-top: 8px;">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: aiExpanded ? 12px : 0;">
          <LucideIcon name="Bot" :size="24" />
          <div>
            <div style="font-size: 16px; font-weight: 600;">AI 复盘分析</div>
            <div style="font-size: 12px; color: var(--muted);">基于你近期数据深度分析</div>
          </div>
        </div>

        <button
          v-if="!aiExpanded"
          class="btn btn-primary btn-full"
          @click="runAI"
          :disabled="statsStore.aiLoading"
        >
          {{ statsStore.aiLoading ? '分析中...' : '开始分析' }}
        </button>

        <div v-if="aiExpanded" style="margin-top: 8px;">
          <div v-if="statsStore.aiLoading" style="display: flex; align-items: center; gap: 8px; padding: 12px; background: rgba(0,122,255,0.06); border-radius: 8px;">
            <div class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></div>
            <span style="font-size: 14px; color: var(--muted);">AI 正在分析你的备考数据...</span>
          </div>
          <div v-if="aiOutput" style="font-size: 14px; line-height: 1.7; white-space: pre-wrap; background: rgba(0,122,255,0.04); border-radius: 8px; padding: 12px;">
            {{ aiOutput }}
          </div>
          <div v-if="statsStore.aiError && !statsStore.aiLoading" style="margin-top: 8px; padding: 12px; background: rgba(255,59,48,0.06); border-radius: 8px; font-size: 14px; color: var(--danger);">
            {{ statsStore.aiError }}
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
