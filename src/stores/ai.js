/**
 * AI 助手 Store
 */
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import db from '../db/index.js';
import { chat, explainQuestion } from '../services/ai.js';

export const useAIStore = defineStore('ai', () => {
  const sessions = ref([]);
  const currentSessionId = ref(null);
  const messages = ref([]);
  const loading = ref(false);
  const streaming = ref(false);
  const streamContent = ref('');
  const error = ref(null);
  const abortController = ref(null);

  const currentMessages = computed(() => {
    if (streaming.value && streamContent.value) {
      return [...messages.value, { role: 'assistant', content: streamContent.value, isStreaming: true }];
    }
    return messages.value;
  });

  async function fetchSessions() {
    sessions.value = await db.getChatSessions();
  }

  async function createSession(title = '新会话', contextType = 'general') {
    const session = await db.createChatSession(title, contextType);
    currentSessionId.value = session.id;
    messages.value = [];
    await fetchSessions();
    return session;
  }

  async function selectSession(sessionId) {
    currentSessionId.value = sessionId;
    messages.value = await db.getChatMessages(sessionId);
  }

  async function sendMessage(content, systemPrompt = null) {
    if (!currentSessionId.value) {
      await createSession();
    }

    // 保存用户消息
    await db.addChatMessage(currentSessionId.value, 'user', content);
    messages.value.push({ role: 'user', content });

    // 准备对话历史
    const history = [];
    if (systemPrompt) {
      history.push({ role: 'system', content: systemPrompt });
    }
    // 取最近20条消息做上下文
    const recentMessages = messages.value.slice(-20);
    for (const msg of recentMessages) {
      if (msg.role !== 'system') {
        history.push({ role: msg.role, content: msg.content });
      }
    }

    // 流式调用
    streaming.value = true;
    streamContent.value = '';
    error.value = null;
    abortController.value = new AbortController();

    try {
      const fullContent = await chat(history, (token) => {
        streamContent.value += token;
      }, abortController.value.signal);

      // 保存完整 AI 回复
      await db.addChatMessage(currentSessionId.value, 'assistant', fullContent);
      messages.value.push({ role: 'assistant', content: fullContent });
      streamContent.value = '';
      return fullContent;
    } catch (err) {
      if (err.name === 'AbortError') {
        const partial = streamContent.value;
        if (partial) {
          await db.addChatMessage(currentSessionId.value, 'assistant', partial);
          messages.value.push({ role: 'assistant', content: partial });
        }
        streamContent.value = '';
        return partial || '已停止生成';
      }
      error.value = err.message;
      throw err;
    } finally {
      streaming.value = false;
      abortController.value = null;
    }
  }

  function stopGeneration() {
    abortController.value?.abort();
  }

  async function explainWithAI(context) {
    streaming.value = true;
    streamContent.value = '';
    error.value = null;

    if (!currentSessionId.value) {
      await createSession('错题解析', 'question-explain');
    }

    try {
      const fullContent = await explainQuestion(context, (token) => {
        streamContent.value += token;
      });

      await db.addChatMessage(currentSessionId.value, 'user',
        `请解析题目：${context.question?.slice(0, 50)}...`);
      await db.addChatMessage(currentSessionId.value, 'assistant', fullContent);
      messages.value.push(
        { role: 'user', content: `请解析题目：${context.question?.slice(0, 50)}...` },
        { role: 'assistant', content: fullContent }
      );
      streamContent.value = '';
      return fullContent;
    } finally {
      streaming.value = false;
    }
  }

  async function deleteSession(sessionId) {
    await db.chatSessions.delete(sessionId);
    await db.chatMessages.where('sessionId').equals(sessionId).delete();
    if (currentSessionId.value === sessionId) {
      currentSessionId.value = null;
      messages.value = [];
    }
    await fetchSessions();
  }

  return {
    sessions, currentSessionId, messages, loading, streaming,
    streamContent, error, currentMessages, abortController,
    fetchSessions, createSession, selectSession, sendMessage,
    stopGeneration, explainWithAI, deleteSession,
  };
});
