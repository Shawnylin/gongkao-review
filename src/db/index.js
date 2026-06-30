/**
 * Dexie 数据库初始化与 CRUD 封装
 * 公务员考试备考复盘统计系统
 */
import Dexie from 'dexie';
import { SCHEMA_CONFIG, SCHEMA_VERSION, DEFAULT_SUBJECTS } from './schema.js';

class GongKaoDB extends Dexie {
  constructor() {
    super('GongKaoReviewDB');
    this.version(SCHEMA_VERSION).stores(SCHEMA_CONFIG);

    // 表引用
    this.subjects = this.table('subjects');
    this.knowledgePoints = this.table('knowledgePoints');
    this.questions = this.table('questions');
    this.records = this.table('records');
    this.reviews = this.table('reviews');
    this.dailyStats = this.table('dailyStats');
    this.chatSessions = this.table('chatSessions');
    this.chatMessages = this.table('chatMessages');
    this.mockExams = this.table('mockExams');
    this.mockExamQuestions = this.table('mockExamQuestions');
    this.settings = this.table('settings');
  }

  /** 初始化默认数据（首次使用时） */
  async initializeDefaults() {
    const count = await this.subjects.count();
    if (count === 0) {
      await this.subjects.bulkAdd(DEFAULT_SUBJECTS);
    }
  }

  // ── 做题记录 ──

  /** 添加单条做题记录，同步更新每日统计和间隔重复调度 */
  async addRecord(record) {
    const id = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = Date.now();
    const fullRecord = { ...record, id, createdAt: now, reviewedAt: now };

    await this.transaction('rw', [this.records, this.dailyStats, this.reviews], async () => {
      await this.records.add(fullRecord);

      // 更新每日统计
      const dateKey = this._dateKey(now);
      await this._updateDailyStats(dateKey, record);

      // 错题自动创建间隔重复调度
      if (!record.isCorrect) {
        await this._ensureReview(record.questionId);
      }
    });

    return fullRecord;
  }

  /** 批量添加做题记录 */
  async addRecordsBulk(records) {
    const now = Date.now();
    const dateKey = this._dateKey(now);
    const fullRecords = records.map((r, i) => ({
      ...r,
      id: `rec_${now}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now + i,
      reviewedAt: now + i,
    }));

    await this.transaction('rw', [this.records, this.dailyStats, this.reviews], async () => {
      await this.records.bulkAdd(fullRecords);
      const summary = this._summarizeRecords(records);
      await this._updateDailyStats(dateKey, summary);

      // 批量创建间隔重复调度
      const errorRecords = fullRecords.filter(r => !r.isCorrect);
      for (const r of errorRecords) {
        await this._ensureReview(r.questionId);
      }
    });

    return fullRecords;
  }

  /** 查询做题记录（支持分页和筛选） */
  async queryRecords({ subjectId, isCorrect, dateFrom, dateTo, limit = 50, offset = 0 } = {}) {
    let collection = this.records.orderBy('createdAt').reverse();

    if (subjectId) {
      collection = collection.and(r => r.subjectId === subjectId);
    }
    if (isCorrect !== undefined) {
      collection = collection.and(r => r.isCorrect === isCorrect);
    }
    if (dateFrom) {
      collection = collection.and(r => r.createdAt >= dateFrom);
    }
    if (dateTo) {
      collection = collection.and(r => r.createdAt <= dateTo);
    }

    const total = await collection.count();
    const items = await collection.offset(offset).limit(limit).toArray();
    return { items, total, hasMore: offset + limit < total };
  }

  /** 获取题目完整做题历史 */
  async getQuestionHistory(questionId) {
    return this.records
      .where('questionId')
      .equals(questionId)
      .reverse()
      .sortBy('createdAt');
  }

  // ── 错题与间隔重复 ──

  /** 获取今日待复习错题 */
  async getTodayReviews() {
    const now = Date.now();
    const endOfDay = now + 86400000;
    return this.reviews
      .where('nextReviewAt')
      .below(endOfDay)
      .toArray();
  }

  /** 获取待复习错题总数 */
  async getTodayReviewCount() {
    const now = Date.now();
    const endOfDay = now + 86400000;
    return this.reviews
      .where('nextReviewAt')
      .below(endOfDay)
      .count();
  }

  /** 更新复习调度结果（SM-2） */
  async updateReviewResult(reviewId, updates) {
    return this.reviews.update(reviewId, updates);
  }

  /** 查询错题列表（支持筛选排序） */
  async queryErrors({ subjectId, errorType, isMastered, sortBy = 'nextReviewAt', limit = 100, offset = 0 } = {}) {
    let collection = this.reviews.orderBy(sortBy);

    if (subjectId) {
      collection = collection.and(r => r.subjectId === subjectId);
    }

    const total = await collection.count();
    const items = await collection.offset(offset).limit(limit).toArray();
    return { items, total, hasMore: offset + limit < total };
  }

  // ── 每日统计 ──

  /** 获取日期范围内的每日统计 */
  async getDailyStats(dateFrom, dateTo) {
    return this.dailyStats
      .where('date')
      .between(dateFrom, dateTo, true, true)
      .toArray();
  }

  /** 获取今日统计概要 */
  async getTodayStats() {
    const dateKey = this._dateKey(Date.now());
    return this.dailyStats.get(dateKey);
  }

  /** 获取本周统计 */
  async getWeekStats() {
    const now = Date.now();
    const weekAgo = now - 7 * 86400000;
    return this.getDailyStats(this._dateKey(weekAgo), this._dateKey(now));
  }

  // ── 设置 ──

  /** 获取设置值 */
  async getSetting(key) {
    const entry = await this.settings.get(key);
    return entry ? entry.value : null;
  }

  /** 设置键值 */
  async setSetting(key, value) {
    await this.settings.put({ key, value, updatedAt: Date.now() });
  }

  // ── 会话管理 ──

  /** 创建 AI 对话会话 */
  async createChatSession(title, contextType = 'general') {
    const session = {
      id: `chat_${Date.now()}`,
      title,
      createdAt: Date.now(),
      contextType,
    };
    await this.chatSessions.add(session);
    return session;
  }

  /** 获取所有会话列表 */
  async getChatSessions() {
    return this.chatSessions.orderBy('createdAt').reverse().toArray();
  }

  /** 添加聊天消息 */
  async addChatMessage(sessionId, role, content) {
    const msg = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sessionId,
      role,
      content,
      createdAt: Date.now(),
    };
    await this.chatMessages.add(msg);
    return msg;
  }

  /** 获取会话消息历史 */
  async getChatMessages(sessionId) {
    return this.chatMessages
      .where('sessionId')
      .equals(sessionId)
      .sortBy('createdAt');
  }

  // ── 模考管理 ──

  /** 创建模考记录 */
  async createMockExam(data) {
    const exam = {
      ...data,
      id: `exam_${Date.now()}`,
      createdAt: Date.now(),
    };
    await this.mockExams.add(exam);
    return exam;
  }

  /** 添加模考题结果 */
  async addMockExamQuestions(examId, questions) {
    const items = questions.map((q, i) => ({
      ...q,
      id: `meq_${examId}_${i}`,
      mockExamId: examId,
    }));
    await this.mockExamQuestions.bulkAdd(items);
    return items;
  }

  /** 获取模考列表 */
  async getMockExams() {
    return this.mockExams.orderBy('examDate').reverse().toArray();
  }

  /** 获取模考详情 */
  async getMockExamDetail(examId) {
    const exam = await this.mockExams.get(examId);
    const questions = await this.mockExamQuestions
      .where('mockExamId')
      .equals(examId)
      .toArray();
    return { exam, questions };
  }

  // ── 数据导出/导入 ──

  /** 导出全量数据为 JSON */
  async exportAll() {
    const tables = [
      'subjects', 'knowledgePoints', 'questions', 'records',
      'reviews', 'dailyStats', 'chatSessions', 'chatMessages',
      'mockExams', 'mockExamQuestions', 'settings'
    ];
    const data = {};
    for (const table of tables) {
      data[table] = await this.table(table).toArray();
    }
    return {
      version: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data,
    };
  }

  /** 导入 JSON 数据 */
  async importAll(exportData) {
    if (!exportData?.data) throw new Error('Invalid export data');
    await this.transaction('rw', Object.keys(exportData.data), async () => {
      for (const [table, items] of Object.entries(exportData.data)) {
        if (this.table(table)) {
          await this.table(table).clear();
          if (items.length > 0) {
            await this.table(table).bulkAdd(items);
          }
        }
      }
    });
  }

  // ── 私有方法 ──

  _dateKey(timestamp) {
    const d = new Date(timestamp);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async _updateDailyStats(dateKey, record) {
    let stats = await this.dailyStats.get(dateKey);
    if (!stats) {
      stats = { date: dateKey, subjectId: '', correctCount: 0, totalCount: 0, studyMinutes: 0, questionTypes: {} };
    }

    if (Array.isArray(record)) {
      // 批量更新
      stats.totalCount += record.totalCount || record.length;
      stats.correctCount += record.correctCount || 0;
      stats.studyMinutes += record.studyMinutes || 0;
    } else {
      stats.totalCount += 1;
      if (record.isCorrect) stats.correctCount += 1;
      if (record.timeSpent) stats.studyMinutes += Math.round(record.timeSpent / 60);
      const type = record.type || 'general';
      stats.questionTypes[type] = (stats.questionTypes[type] || 0) + 1;
    }

    await this.dailyStats.put(stats);
  }

  _summarizeRecords(records) {
    return {
      totalCount: records.length,
      correctCount: records.filter(r => r.isCorrect).length,
      studyMinutes: records.reduce((sum, r) => sum + (r.timeSpent || 0), 0) / 60,
    };
  }

  async _ensureReview(questionId) {
    const existing = await this.reviews.where('questionId').equals(questionId).first();
    if (!existing) {
      await this.reviews.add({
        id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        questionId,
        nextReviewAt: Date.now() + 86400000, // 明天
        interval: 1,
        easeFactor: 2.5,
        repetitionCount: 0,
        lastReviewedAt: Date.now(),
      });
    }
  }
}

export const db = new GongKaoDB();
export default db;
