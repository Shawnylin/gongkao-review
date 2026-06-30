/**
 * 统计面板 Store
 */
import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  getOverviewStats,
  getAccuracyTrend,
  getModuleMastery,
  getErrorDistribution,
  getKnowledgePointRanking,
  getTimeDistribution,
} from '../services/stats.js';
import { generateReviewAnalysis, generateFallbackAdvice } from '../services/ai.js';

export const useStatsStore = defineStore('stats', () => {
  const overview = ref({});
  const accuracyTrend = ref([]);
  const moduleMastery = ref([]);
  const errorDistribution = ref([]);
  const knowledgeRanking = ref([]);
  const timeDistribution = ref([]);
  const loading = ref(false);
  const aiLoading = ref(false);
  const aiResult = ref('');
  const aiError = ref(null);

  async function fetchAll(days = 7) {
    loading.value = true;
    try {
      const [ov, trend, mastery, errors, ranking, time] = await Promise.all([
        getOverviewStats(),
        getAccuracyTrend(days),
        getModuleMastery(),
        getErrorDistribution(),
        getKnowledgePointRanking(),
        getTimeDistribution(days),
      ]);
      overview.value = ov;
      accuracyTrend.value = trend;
      moduleMastery.value = mastery;
      errorDistribution.value = errors;
      knowledgeRanking.value = ranking;
      timeDistribution.value = time;
    } finally {
      loading.value = false;
    }
  }

  async function fetchOverview() {
    overview.value = await getOverviewStats();
  }

  async function runAIAnalysis(onToken) {
    aiLoading.value = true;
    aiResult.value = '';
    aiError.value = null;

    try {
      const result = await generateReviewAnalysis(onToken);
      aiResult.value = result;
      return result;
    } catch (err) {
      if (err.message === 'NO_API_KEY') {
        aiError.value = '请先在设置中配置 DeepSeek API Key';
      } else if (err.message.startsWith('API_ERROR:')) {
        const [, status, body] = err.message.split(':');
        if (status === '401') aiError.value = 'API Key 无效，请检查设置';
        else if (status === '402') aiError.value = 'API 余额不足';
        else if (status === '429') aiError.value = 'API 请求过于频繁，请稍后重试';
        else aiError.value = `API 错误 (${status})`;
      } else {
        aiError.value = `分析失败: ${err.message}`;
      }

      // 降级为本地建议
      const fallback = generateFallbackAdvice(overview.value, moduleMastery.value);
      aiResult.value = fallback.advice.map(a => `- ${a}`).join('\n');
      return aiResult.value;
    } finally {
      aiLoading.value = false;
    }
  }

  return {
    overview, accuracyTrend, moduleMastery, errorDistribution,
    knowledgeRanking, timeDistribution, loading,
    aiLoading, aiResult, aiError,
    fetchAll, fetchOverview, runAIAnalysis,
  };
});
