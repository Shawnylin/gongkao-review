/**
 * 做题记录 Store
 */
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import db from '../db/index.js';

export const useRecordsStore = defineStore('records', () => {
  const records = ref([]);
  const todayStats = ref({ totalCount: 0, correctCount: 0, studyMinutes: 0 });
  const loading = ref(false);

  const todayCorrectRate = computed(() => {
    const s = todayStats.value;
    return s.totalCount > 0 ? Math.round(s.correctCount / s.totalCount * 100) : 0;
  });

  async function fetchTodayStats() {
    const stats = await db.getTodayStats();
    todayStats.value = stats || { totalCount: 0, correctCount: 0, studyMinutes: 0 };
  }

  async function addRecord(record) {
    loading.value = true;
    try {
      const result = await db.addRecord(record);
      await fetchTodayStats();
      return result;
    } finally {
      loading.value = false;
    }
  }

  async function addRecordsBulk(recordsList) {
    loading.value = true;
    try {
      const result = await db.addRecordsBulk(recordsList);
      await fetchTodayStats();
      return result;
    } finally {
      loading.value = false;
    }
  }

  async function queryRecords(params) {
    loading.value = true;
    try {
      return await db.queryRecords(params);
    } finally {
      loading.value = false;
    }
  }

  async function getQuestionHistory(questionId) {
    return db.getQuestionHistory(questionId);
  }

  return {
    records, todayStats, loading, todayCorrectRate,
    fetchTodayStats, addRecord, addRecordsBulk, queryRecords, getQuestionHistory,
  };
});
