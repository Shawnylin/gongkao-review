/**
 * 统计聚合服务
 * 从 IndexedDB 原始数据聚合为可视化所需的结构化数据
 */
import db from '../db/index.js';

/**
 * 获取概览统计数据
 * @returns {Object} { todayCount, todayCorrectRate, weekCount, pendingReviewCount, weekTrend }
 */
export async function getOverviewStats() {
  const now = Date.now();
  const todayKey = dateKey(now);
  const weekKey = dateKey(now - 6 * 86400000);

  // 今日统计
  const todayStats = await db.getTodayStats() || { correctCount: 0, totalCount: 0, studyMinutes: 0 };
  const todayTotal = await db.records
    .where('createdAt')
    .above(now - 86400000)
    .count();

  // 昨日统计（用于趋势对比）
  const yesterdayKey = dateKey(now - 86400000);
  const yesterdayStats = await db.dailyStats.get(yesterdayKey);
  const yesterdayRate = yesterdayStats?.totalCount > 0
    ? (yesterdayStats.correctCount / yesterdayStats.totalCount * 100)
    : 0;

  const todayCorrectRate = todayStats.totalCount > 0
    ? Math.round(todayStats.correctCount / todayStats.totalCount * 100)
    : 0;

  const correctRateTrend = yesterdayRate > 0
    ? todayCorrectRate - yesterdayRate
    : 0;

  // 本周统计
  const weekStats = await db.getDailyStats(weekKey, todayKey);
  const weekTotal = weekStats.reduce((s, d) => s + (d.totalCount || 0), 0);

  // 待复习
  const pendingReviewCount = await db.getTodayReviewCount();

  return {
    todayCount: todayStats.totalCount || todayTotal,
    todayCorrectRate,
    correctRateTrend: Math.round(correctRateTrend * 10) / 10,
    weekCount: weekTotal,
    pendingReviewCount,
    todayStudyMinutes: todayStats.studyMinutes || 0,
  };
}

/**
 * 获取正确率趋势（每日）
 * @param {number} days - 天数
 * @returns {Array<{date: string, rate: number, count: number}>}
 */
export async function getAccuracyTrend(days = 30) {
  const now = Date.now();
  const fromKey = dateKey(now - (days - 1) * 86400000);
  const toKey = dateKey(now);

  const stats = await db.getDailyStats(fromKey, toKey);
  const statsMap = new Map(stats.map(s => [s.date, s]));

  const result = [];
  const start = new Date(fromKey);
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const key = dateKey(d.getTime());
    const dayStats = statsMap.get(key);
    result.push({
      date: key,
      rate: dayStats && dayStats.totalCount > 0
        ? Math.round(dayStats.correctCount / dayStats.totalCount * 100)
        : 0,
      count: dayStats?.totalCount || 0,
      studyMinutes: dayStats?.studyMinutes || 0,
    });
  }
  return result;
}

/**
 * 获取各模块掌握度（雷达图数据）
 * @returns {Array<{subject: string, rate: number, target: number}>}
 */
export async function getModuleMastery() {
  const subjects = await db.subjects.toArray();
  const weekAgo = Date.now() - 30 * 86400000;

  const result = [];
  for (const subject of subjects) {
    const records = await db.records
      .where('subjectId')
      .equals(subject.id)
      .filter(r => r.createdAt >= weekAgo)
      .toArray();

    const total = records.length;
    const correct = records.filter(r => r.isCorrect).length;
    result.push({
      subject: subject.name,
      subjectId: subject.id,
      rate: total > 0 ? Math.round(correct / total * 100) : 0,
      target: 70, // 目标线
      count: total,
    });
  }
  return result;
}

/**
 * 获取错因分布（饼图数据）
 * @returns {Array<{name: string, value: number, color: string}>}
 */
export async function getErrorDistribution() {
  const now = Date.now();
  const monthAgo = now - 30 * 86400000;

  const records = await db.records
    .where('createdAt')
    .above(monthAgo)
    .filter(r => !r.isCorrect && r.errorTags && r.errorTags.length > 0)
    .toArray();

  const errorMap = {};
  for (const r of records) {
    for (const tag of r.errorTags) {
      errorMap[tag] = (errorMap[tag] || 0) + 1;
    }
  }

  const ERROR_LABELS = {
    calculation: { label: '计算错误', color: '#FF3B30' },
    examination: { label: '审题偏差', color: '#FF9500' },
    concept:     { label: '概念模糊', color: '#AF52DE' },
    step:        { label: '步骤遗漏', color: '#5AC8FA' },
    time:        { label: '时间不足', color: '#FF6482' },
  };

  const total = Object.values(errorMap).reduce((s, v) => s + v, 0);

  return Object.entries(errorMap)
    .map(([key, value]) => ({
      name: ERROR_LABELS[key]?.label || key,
      value,
      color: ERROR_LABELS[key]?.color || '#8E8E93',
      percentage: total > 0 ? Math.round(value / total * 100) : 0,
    }))
    .sort((a, b) => b.value - a.value);
}

/**
 * 获取知识点正确率排行
 * @returns {Array<{name: string, rate: number, subjectId: string}>}
 */
export async function getKnowledgePointRanking() {
  const kps = await db.knowledgePoints.toArray();
  if (kps.length === 0) {
    // 无知识点数据时，按科目聚合返回
    const modules = await getModuleMastery();
    return modules.map(m => ({
      name: m.subject,
      rate: m.rate,
      subjectId: m.subjectId,
      count: m.count,
      isWeak: m.rate < 60,
    })).sort((a, b) => a.rate - b.rate);
  }

  // 有知识点数据时，按知识点聚合
  const result = [];
  for (const kp of kps) {
    const records = await db.records
      .where('subjectId')
      .equals(kp.subjectId)
      .filter(r => r.questionId && r.createdAt > Date.now() - 30 * 86400000)
      .toArray();

    const total = records.length;
    const correct = records.filter(r => r.isCorrect).length;
    const rate = total > 0 ? Math.round(correct / total * 100) : 0;

    result.push({
      name: kp.name,
      rate,
      subjectId: kp.subjectId,
      count: total,
      isWeak: rate < 60,
    });
  }

  return result.sort((a, b) => a.rate - b.rate);
}

/**
 * 获取时间分配数据
 * @returns {Array<{date: string, subjects: Object}>}
 */
export async function getTimeDistribution(days = 14) {
  const trend = await getAccuracyTrend(days);
  return trend.map(t => ({
    date: t.date,
    totalMinutes: t.studyMinutes,
  }));
}

/**
 * 构建 AI 复盘所需的结构化摘要
 * @returns {Object} statsSummary
 */
export async function buildAISummary() {
  const overview = await getOverviewStats();
  const accuracyTrend = await getAccuracyTrend(7);
  const moduleMastery = await getModuleMastery();
  const errorDistribution = await getErrorDistribution();
  const knowledgeRanking = await getKnowledgePointRanking();

  return {
    period: '近7天',
    overview,
    accuracyTrend: accuracyTrend.slice(-7),
    moduleMastery,
    errorDistribution,
    weakPoints: knowledgeRanking.filter(k => k.isWeak),
    generatedAt: new Date().toISOString(),
  };
}

function dateKey(timestamp) {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
