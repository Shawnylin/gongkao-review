<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useErrorsStore } from '../stores/errors.js';
import db from '../db/index.js';
import LucideIcon from '../components/common/LucideIcon.vue';
import { getMasteryLevel, estimateReviewMinutes } from '../services/sm2.js';

const route = useRoute();
const router = useRouter();
const errorsStore = useErrorsStore();

const reviewQueue = ref([]);
const currentIndex = ref(0);
const showResult = ref(false);
const quality = ref(0);
const completed = ref(false);

const currentReview = computed(() => reviewQueue.value[currentIndex.value] || null);
const totalCount = computed(() => reviewQueue.value.length);
const progress = computed(() => totalCount.value > 0 ? Math.round((currentIndex.value / totalCount.value) * 100) : 0);

const qualityOptions = [
  { value: 0, label: '完全忘记', icon: 'Frown', desc: '完全不记得' },
  { value: 1, label: '似曾相识', icon: 'HelpCircle', desc: '错了但有印象' },
  { value: 2, label: '容易想起', icon: 'Smile', desc: '错了但看到答案就懂了' },
  { value: 3, label: '很吃力', icon: 'AlertTriangle', desc: '答对但花了很久' },
  { value: 4, label: '少量迟疑', icon: 'SmilePlus', desc: '答对且基本顺利' },
  { value: 5, label: '轻松答对', icon: 'Target', desc: '秒杀，毫无压力' },
];

onMounted(async () => {
  await errorsStore.fetchTodayDue();
  reviewQueue.value = [...errorsStore.reviews];
  if (reviewQueue.value.length === 0) {
    completed.value = true;
  }
});

async function submitQuality(val) {
  quality.value = val;
  showResult.value = true;

  const review = currentReview.value;
  if (review) {
    await errorsStore.submitReview(review.questionId, val);
  }
}

function nextCard() {
  showResult.value = false;
  quality.value = 0;

  if (currentIndex.value < totalCount.value - 1) {
    currentIndex.value++;
  } else {
    completed.value = true;
  }
}

function finish() {
  router.push('/');
}

function formatTime(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}
</script>

<template>
  <div class="page" style="height: 100vh; display: flex; flex-direction: column; padding: 0;">
    <!-- 顶部进度 -->
    <div style="padding: 16px; padding-top: calc(16px + var(--safe-top));">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <button class="btn btn-ghost btn-sm" @click="finish"><LucideIcon name="X" :size="16" /> 退出</button>
        <span style="font-size: 14px; font-weight: 600;">{{ currentIndex + 1 }} / {{ totalCount }}</span>
      </div>
      <div class="progress-bar">
        <div class="progress-bar-fill" :style="{ width: progress + '%' }"></div>
      </div>
    </div>

    <!-- 全部完成 -->
    <div v-if="completed" style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px;">
      <LucideIcon name="PartyPopper" :size="64" style="margin-bottom: 16px;" />
      <div style="font-size: 22px; font-weight: 700; margin-bottom: 8px;">今日复习完成！</div>
      <div style="font-size: 15px; color: var(--muted); text-align: center; margin-bottom: 24px;">
        共复习了 {{ totalCount }} 道错题<br/>
        每复习一次，记忆更牢固一分
      </div>
      <button class="btn btn-primary" @click="finish">返回首页</button>
    </div>

    <!-- 复习卡片 -->
    <div v-else style="flex: 1; padding: 16px; display: flex; flex-direction: column;">
      <div class="card" style="flex: 1; display: flex; flex-direction: column; justify-content: center; margin-bottom: 16px;">
        <div style="text-align: center; margin-bottom: 16px;">
          <div style="font-size: 14px; color: var(--muted);">{{ currentReview?.subjectId || '' }}</div>
        </div>

        <!-- 错题信息 -->
        <div style="text-align: center; margin-bottom: 20px;">
          <div style="font-size: 16px; line-height: 1.6; margin-bottom: 8px;">
            {{ currentReview?.question?.source || '题目' }}
          </div>
          <div style="font-size: 14px; color: var(--muted);">
            已复习 {{ currentReview?.repetitionCount || 0 }} 次
            · 上次 {{ currentReview?.lastReviewedAt ? formatTime(currentReview.lastReviewedAt) : '未复习' }}
          </div>
          <div style="margin-top: 8px;">
            <span class="chip" :class="{
              'chip-success': (currentReview?.repetitionCount || 0) >= 3,
              'chip-warning': (currentReview?.repetitionCount || 0) < 3 && (currentReview?.repetitionCount || 0) > 0,
              'chip-error': (currentReview?.repetitionCount || 0) === 0
            }">
              {{ getMasteryLevel(currentReview) }}
            </span>
          </div>
        </div>

        <!-- 评价按钮 -->
        <div v-if="!showResult" style="margin-top: auto;">
          <div style="font-size: 14px; font-weight: 600; text-align: center; margin-bottom: 12px;">
            这次复习的效果如何？
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px;">
            <button
              v-for="opt in qualityOptions"
              :key="opt.value"
              class="btn btn-ghost"
              style="flex-direction: column; height: auto; padding: 12px 8px; border: 1px solid var(--rule); border-radius: var(--radius-sm);"
              @click="submitQuality(opt.value)"
            >
              <LucideIcon :name="opt.icon" :size="24" style="margin-bottom: 4px;" />
              <span style="font-size: 12px; font-weight: 500;">{{ opt.label }}</span>
              <span style="font-size: 10px; color: var(--muted); margin-top: 2px;">{{ opt.desc }}</span>
            </button>
          </div>
        </div>

        <!-- 复习结果反馈 -->
        <div v-else style="margin-top: auto; text-align: center;">
          <div style="margin-bottom: 12px;">
            <LucideIcon :name="quality < 3 ? 'Award' : 'PartyPopper'" :size="48" />
          </div>
          <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">
            {{ quality < 3 ? '继续加油！' : '很好！' }}
          </div>
          <div style="font-size: 14px; color: var(--muted); margin-bottom: 16px;">
            <template v-if="quality < 3">
              这道题将在明天重新复习
            </template>
            <template v-else>
              下次复习将在 {{ currentReview?.interval || 1 }} 天后
            </template>
          </div>
          <button class="btn btn-primary btn-full" @click="nextCard">
            {{ currentIndex < totalCount - 1 ? '下一题' : '完成复习' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
