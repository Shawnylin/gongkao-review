/**
 * SM-2 间隔重复算法
 * 基于 SuperMemo 2 经典算法，为公考备考场景微调
 */

/**
 * 执行 SM-2 调度计算
 * @param {number} quality - 用户自评质量 (0-5)
 *   0=完全忘记, 1=错了但似曾相识, 2=错了但容易想起
 *   3=对了但很吃力, 4=对了有少量迟疑, 5=轻松答对
 * @param {Object} card - 复习卡片当前状态
 * @param {number} card.interval - 当前间隔（天）
 * @param {number} card.easeFactor - 难度系数
 * @param {number} card.repetitionCount - 已重复次数
 * @returns {Object} 更新后的卡片状态
 */
export function scheduleReview(quality, card) {
  const updated = { ...card };

  if (quality < 3) {
    // 答错：重置重复次数，间隔归零
    updated.repetitionCount = 0;
    updated.interval = 1;
  } else {
    // 答对：按 SM-2 算法推进间隔
    if (updated.repetitionCount === 0) {
      updated.interval = 1;
    } else if (updated.repetitionCount === 1) {
      updated.interval = 6;
    } else {
      updated.interval = Math.round(updated.interval * updated.easeFactor);
    }
    updated.repetitionCount += 1;
  }

  // 更新难度系数 (easeFactor)
  updated.easeFactor = updated.easeFactor +
    (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  updated.easeFactor = Math.max(1.3, updated.easeFactor);

  // 计算下次复习时间
  updated.nextReviewAt = Date.now() + updated.interval * 86400000;
  updated.lastReviewedAt = Date.now();

  return updated;
}

/**
 * 获取某道题的掌握程度描述
 * @param {Object} review
 * @returns {string}
 */
export function getMasteryLevel(review) {
  if (!review || review.repetitionCount === 0) return '未掌握';
  if (review.repetitionCount < 3) return '初步掌握';
  if (review.repetitionCount < 6) return '基本掌握';
  if (review.repetitionCount < 10) return '熟练掌握';
  return '牢固掌握';
}

/**
 * 获取记忆健康度 (0-100)
 * @param {Object} review
 * @returns {number}
 */
export function getMemoryHealth(review) {
  if (!review) return 0;
  const elapsed = (Date.now() - review.lastReviewedAt) / 86400000;
  const overdue = Math.max(0, elapsed - review.interval);
  const ratio = review.interval > 0 ? overdue / review.interval : 1;
  return Math.round(Math.max(0, 100 - ratio * 100));
}

/**
 * 批量获取今日待复习卡片
 * @param {Array} reviews - 所有 review 记录
 * @returns {Array} 今日到期的卡片
 */
export function getTodayDueCards(reviews) {
  const endOfDay = Date.now() + 86400000;
  return reviews.filter(r => r.nextReviewAt <= endOfDay)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

/**
 * 预估复习用时（分钟）
 * @param {number} count - 待复习题数
 * @returns {number}
 */
export function estimateReviewMinutes(count) {
  // 平均每道题（含思考+自评）约 60-90 秒
  return Math.ceil(count * 1.25);
}
