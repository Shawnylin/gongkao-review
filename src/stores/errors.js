/**
 * 错题本 Store
 */
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import db from '../db/index.js';
import { scheduleReview, getMasteryLevel, estimateReviewMinutes } from '../services/sm2.js';

export const useErrorsStore = defineStore('errors', () => {
  const reviews = ref([]);
  const todayDueCount = ref(0);
  const loading = ref(false);
  const currentReview = ref(null);

  const todayDueMinutes = computed(() => estimateReviewMinutes(todayDueCount.value));

  async function fetchTodayDue() {
    const count = await db.getTodayReviewCount();
    todayDueCount.value = count;
    const items = await db.getTodayReviews();
    reviews.value = items;
    return items;
  }

  async function startReview(questionId) {
    const review = await db.reviews
      .where('questionId').equals(questionId).first();
    currentReview.value = review;
    return review;
  }

  async function submitReview(questionId, quality) {
    loading.value = true;
    try {
      const review = await db.reviews
        .where('questionId').equals(questionId).first();
      if (!review) throw new Error('Review not found');

      const updated = scheduleReview(quality, review);
      await db.updateReviewResult(review.id, updated);
      await fetchTodayDue();
      return updated;
    } finally {
      loading.value = false;
    }
  }

  async function queryErrors(params) {
    loading.value = true;
    try {
      return await db.queryErrors(params);
    } finally {
      loading.value = false;
    }
  }

  async function markAsMastered(questionId) {
    const review = await db.reviews
      .where('questionId').equals(questionId).first();
    if (review) {
      await db.updateReviewResult(review.id, { repetitionCount: 999 });
      await fetchTodayDue();
    }
  }

  function getLevel(review) {
    return getMasteryLevel(review);
  }

  return {
    reviews, todayDueCount, todayDueMinutes, loading, currentReview,
    fetchTodayDue, startReview, submitReview, queryErrors, markAsMastered, getLevel,
  };
});
