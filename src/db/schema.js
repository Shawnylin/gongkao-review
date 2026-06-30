/**
 * Dexie.js Schema 定义
 * 公务员考试备考复盘统计系统
 */
export const SCHEMA_VERSION = 1;

export const SCHEMA_CONFIG = {
  subjects:         'id, name, order, createdAt',
  knowledgePoints:  'id, subjectId, parentId, name, level, *tags',
  questions:        'id, subjectId, type, difficulty, source, createdAt, *tags',
  records:          'id, questionId, subjectId, isCorrect, timeSpent, reviewedAt, createdAt, *errorTags',
  reviews:          'id, questionId, nextReviewAt, interval, easeFactor, repetitionCount, lastReviewedAt',
  dailyStats:       'date, subjectId, correctCount, totalCount, studyMinutes, questionTypes',
  chatSessions:     'id, title, createdAt, contextType',
  chatMessages:     'id, sessionId, role, content, createdAt',
  mockExams:        'id, title, totalScore, examDate, createdAt',
  mockExamQuestions:'id, mockExamId, questionId, score, timeSpent',
  settings:         'key, value, updatedAt'
};

/** 预置科目数据 */
export const DEFAULT_SUBJECTS = [
  { id: 'xingce-changshi',   name: '常识判断',   category: '行测', order: 0, createdAt: Date.now() },
  { id: 'xingce-yanyu',      name: '言语理解',   category: '行测', order: 1, createdAt: Date.now() },
  { id: 'xingce-shuliang',   name: '数量关系',   category: '行测', order: 2, createdAt: Date.now() },
  { id: 'xingce-panduan',    name: '判断推理',   category: '行测', order: 3, createdAt: Date.now() },
  { id: 'xingce-ziliao',     name: '资料分析',   category: '行测', order: 4, createdAt: Date.now() },
  { id: 'shenlun',           name: '申论',       category: '申论', order: 5, createdAt: Date.now() },
];

/** 错因类型 */
export const ERROR_TYPES = [
  { id: 'calculation', label: '计算错误', color: '#FF3B30' },
  { id: 'examination', label: '审题偏差', color: '#FF9500' },
  { id: 'concept',     label: '概念模糊', color: '#AF52DE' },
  { id: 'step',        label: '步骤遗漏', color: '#5AC8FA' },
  { id: 'time',        label: '时间不足', color: '#FF6482' },
];

/** 题型映射 */
export const QUESTION_TYPES = {
  'xingce-changshi': ['时政', '法律', '经济', '历史', '科技', '人文'],
  'xingce-yanyu':    ['主旨概括', '意图判断', '细节理解', '语句排序', '逻辑填空', '语句表达'],
  'xingce-shuliang': ['数字推理', '数学运算'],
  'xingce-panduan':  ['图形推理', '定义判断', '类比推理', '逻辑判断'],
  'xingce-ziliao':   ['文字材料', '表格材料', '图形材料', '综合材料'],
  'shenlun':         ['概括归纳', '综合分析', '对策题', '应用文', '大作文'],
};
