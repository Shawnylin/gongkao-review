/**
 * DeepSeek API 封装
 * 支持流式响应、重试、降级
 */
import db from '../db/index.js';
import { buildAISummary } from './stats.js';

const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/chat/completions';
const DEFAULT_MODEL = 'deepseek-v4-flash';

// 系统 Prompt（利用上下文缓存降本）
const REVIEW_SYSTEM_PROMPT = `你是一位专业的公务员考试备考分析师。
你的任务是分析考生的做题数据，给出个性化的复盘建议。

分析维度：
1. 整体趋势：正确率上升/下降，做题量是否达标
2. 模块分析：哪些模块强、哪些弱，与上周对比
3. 错因诊断：主要错因类型，是否系统性问题
4. 时间管理：各模块用时是否合理
5. 行动建议：下周应重点关注的 3 个行动项

输出格式：使用 Markdown，包含标题、列表、加粗。
建议要具体、可操作，避免空泛的"多练习"之类的话。`;

const EXPLAIN_SYSTEM_PROMPT = `你是一位公务员考试解题专家。
请根据题目信息和用户的作答情况，给出清晰的解题思路分析。

输出格式：使用 Markdown。
1. 考点定位：指出本题考查什么
2. 错误分析：用户为什么选错
3. 正确思路：如何正确地解这道题
4. 避坑指南：类似题目应该注意什么`;

/**
 * 获取 API Key（从 IndexedDB 解密获取）
 */
async function getApiKey() {
  return db.getSetting('deepseek_api_key');
}

/**
 * 获取模型设置
 */
async function getModel() {
  const model = await db.getSetting('model');
  return model || DEFAULT_MODEL;
}

/**
 * 验证 API Key 有效性
 */
export async function validateApiKey() {
  try {
    const apiKey = await getApiKey();
    if (!apiKey) return { valid: false, error: '未设置 API Key' };

    const response = await fetch('https://api.deepseek.com/v1/models', {
      headers: { 'Authorization': `Bearer ${apiKey}` },
    });

    if (response.ok) return { valid: true };
    if (response.status === 401) return { valid: false, error: 'API Key 无效或已吊销' };
    if (response.status === 402) return { valid: false, error: '余额不足，请充值' };
    if (response.status === 429) return { valid: false, error: '请求过于频繁' };
    const body = await response.text().catch(() => '');
    return { valid: false, error: `HTTP ${response.status}: ${body.slice(0, 100)}` };
  } catch (err) {
    return { valid: false, error: `网络错误: ${err.message}` };
  }
}

/**
 * AI 复盘分析（流式）
 * @param {function} onToken - 每收到一个 token 的回调
 * @param {AbortSignal} signal - 中断信号
 * @returns {Promise<string>} 完整分析结果
 */
export async function generateReviewAnalysis(onToken, signal) {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error('NO_API_KEY');

  // 构建数据摘要
  const summary = await buildAISummary();

  const messages = [
    { role: 'system', content: REVIEW_SYSTEM_PROMPT },
    { role: 'user', content: `以下是考生近7天的备考数据：\n\n${JSON.stringify(summary, null, 2)}\n\n请基于以上数据生成复盘分析报告。` },
  ];

  return streamChat(messages, onToken, signal);
}

/**
 * 错题解析
 * @param {Object} context - 题目上下文
 * @param {function} onToken - 流式回调
 * @param {AbortSignal} signal
 */
export async function explainQuestion(context, onToken, signal) {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error('NO_API_KEY');

  const prompt = buildExplainPrompt(context);
  const messages = [
    { role: 'system', content: EXPLAIN_SYSTEM_PROMPT },
    { role: 'user', content: prompt },
  ];

  return streamChat(messages, onToken, signal);
}

/**
 * 通用 AI 对话
 * @param {Array} history - 对话历史 [{role, content}]
 * @param {function} onToken
 * @param {AbortSignal} signal
 */
export async function chat(history, onToken, signal) {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error('NO_API_KEY');

  return streamChat(history, onToken, signal);
}

/**
 * 核心流式调用
 */
async function streamChat(messages, onToken, signal) {
  const apiKey = await getApiKey();
  const model = await getModel();

  const response = await fetch(DEEPSEEK_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      temperature: 1.3,
      max_tokens: 4096,
    }),
    signal,
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`API_ERROR:${response.status}:${errBody.slice(0, 200)}`);
  }

  if (!response.body) throw new Error('浏览器不支持 ReadableStream');

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullContent = '';
  let retryCount = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(':')) continue; // keep-alive
      if (trimmed === 'data: [DONE]') break;

      if (trimmed.startsWith('data: ')) {
        const jsonStr = trimmed.slice(6);
        try {
          const chunk = JSON.parse(jsonStr);
          const token = chunk.choices?.[0]?.delta?.content || '';
          if (token) {
            fullContent += token;
            onToken?.(token);
          }
        } catch {
          // 解析失败则重试一次
          if (retryCount++ < 1) {
            buffer = trimmed + '\n';
          }
        }
      }
    }
  }

  return fullContent;
}

/**
 * 在 CORS 失败时生成本地降级建议
 */
export function generateFallbackAdvice(overview, moduleMastery) {
  const weak = moduleMastery.filter(m => m.rate < 60).map(m => m.subject);
  const advice = [];

  if (overview.todayCorrectRate < 60) {
    advice.push('📉 本周正确率偏低，建议放慢做题节奏，重视错题复盘质量而非数量。');
  }

  if (weak.length > 0) {
    advice.push(`🎯 薄弱模块：${weak.join('、')}，建议每日安排专项训练 15-20 分钟。`);
  }

  if (overview.pendingReviewCount > 20) {
    advice.push(`📚 待复习错题积压 ${overview.pendingReviewCount} 道，建议优先清理旧错题再刷新题。`);
  }

  if (overview.weekCount < 50) {
    advice.push('📊 本周做题量不足，建议将每日目标设为至少 10 题。');
  }

  if (advice.length === 0) {
    advice.push('✅ 整体备考状态良好，继续保持现有节奏。建议每周做一次完整套题检验水平。');
  }

  return {
    title: '📋 本地生成的基础建议',
    advice,
    isFallback: true,
  };
}

/**
 * 构建错题解析 Prompt
 */
function buildExplainPrompt(context) {
  return `## 题目信息
- 科目：${context.subject || '未知'}
- 题型：${context.type || '未知'}
- 题目：${context.question || '未录入题干的文本'}

## 用户作答
- 用户的选择：${context.userAnswer || '未记录'}
- 正确答案：${context.correctAnswer || '未记录'}
- 正确性：${context.isCorrect ? '正确' : '错误'}
- 错因标签：${(context.errorTags || []).join('、') || '无'}

请分析这道题的解题思路。`;
}
