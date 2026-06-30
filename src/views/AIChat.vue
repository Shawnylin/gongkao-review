<script setup>
import { ref, onMounted, nextTick, watch } from 'vue';
import { useAIStore } from '../stores/ai.js';
import LucideIcon from '../components/common/LucideIcon.vue';

const aiStore = useAIStore();
const inputText = ref('');
const messagesContainer = ref(null);
const showSessions = ref(false);
const showWelcome = ref(true);

const quickPrompts = [
  '分析我本周的备考情况',
  '我哪些知识点最薄弱？',
  '制定下周复习计划',
  '提高资料分析正确率的建议',
];

onMounted(async () => {
  await aiStore.fetchSessions();
  if (aiStore.sessions.length > 0) {
    showWelcome.value = false;
  }
});

watch(() => aiStore.messages.length, async () => {
  await nextTick();
  scrollToBottom();
});

watch(() => aiStore.streaming, (v) => {
  if (v) showWelcome.value = false;
});

function scrollToBottom() {
  if (messagesContainer.value) {
    messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
  }
}

async function send() {
  const text = inputText.value.trim();
  if (!text || aiStore.streaming) return;
  inputText.value = '';
  showWelcome.value = false;
  try {
    await aiStore.sendMessage(text);
  } catch (err) {
    // 错误已经在 store 中处理
  }
}

function quickSend(prompt) {
  inputText.value = prompt;
  send();
}

function stop() {
  aiStore.stopGeneration();
}

function newSession() {
  aiStore.createSession('新会话');
  showWelcome.value = true;
}

async function selectSession(session) {
  showSessions.value = false;
  showWelcome.value = false;
  await aiStore.selectSession(session.id);
}

function formatTime(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// 渲染 Markdown 为简化 HTML
function renderMarkdown(text) {
  if (!text) return '';
  let html = text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/### (.*?)$/gm, '<strong style="font-size:16px;display:block;margin:10px 0 4px;">$1</strong>')
    .replace(/## (.*?)$/gm, '<strong style="font-size:18px;display:block;margin:12px 0 6px;">$1</strong>')
    .replace(/# (.*?)$/gm, '<strong style="font-size:20px;display:block;margin:14px 0 8px;">$1</strong>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^- (.*?)$/gm, '• $1<br/>')
    .replace(/\n/g, '<br/>');
  return html;
}
</script>

<template>
  <div class="page" style="display: flex; flex-direction: column; height: calc(100vh - var(--tab-bar-total-height)); padding: 0;">
    <!-- 导航栏 -->
    <div class="nav-bar" style="padding: var(--spacing-sm) var(--spacing-md); padding-top: calc(var(--spacing-sm) + var(--safe-top));">
      <div style="display: flex; align-items: center; gap: 8px;">
        <button class="btn btn-ghost btn-sm" @click="showSessions = !showSessions" title="会话历史">
          <LucideIcon name="Menu" :size="20" />
        </button>
        <div>
          <div class="nav-bar-title" style="font-size: 18px;">AI 助手</div>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 6px;">
        <span style="width: 8px; height: 8px; border-radius: 50%; background: var(--success);"></span>
        <span style="font-size: 12px; color: var(--muted);">DeepSeek V4</span>
        <button class="btn btn-ghost btn-sm" @click="newSession" title="新会话">
          <LucideIcon name="PenSquare" :size="16" />
        </button>
      </div>
    </div>

    <!-- 会话侧边栏 -->
    <Teleport to="body">
      <div v-if="showSessions" class="sheet-overlay" @click="showSessions = false"></div>
      <div v-if="showSessions" style="position: fixed; left: 0; top: 0; bottom: 0; width: 260px; background: var(--bg2); z-index: 201; padding: 16px; padding-top: calc(16px + var(--safe-top)); box-shadow: 4px 0 20px rgba(0,0,0,0.1); animation: slideIn 0.25s ease-out;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
          <strong>会话历史</strong>
          <button class="btn btn-ghost btn-sm" @click="showSessions = false"><LucideIcon name="X" :size="16" /></button>
        </div>
        <div v-if="aiStore.sessions.length === 0" style="font-size: 14px; color: var(--muted); text-align: center; padding: 20px;">
          暂无历史会话
        </div>
        <div v-for="s in aiStore.sessions" :key="s.id"
          class="list-item" @click="selectSession(s)"
          :style="{ borderRadius: '8px', cursor: 'pointer' }"
        >
          <div style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ s.title }}</div>
          <button class="btn btn-ghost btn-sm" @click.stop="aiStore.deleteSession(s.id)"><LucideIcon name="Trash2" :size="16" /></button>
        </div>
        <style>
          @keyframes slideIn {
            from { transform: translateX(-100%); }
            to { transform: translateX(0); }
          }
        </style>
      </div>
    </Teleport>

    <!-- 消息区域 -->
    <div ref="messagesContainer" style="flex: 1; overflow-y: auto; padding: 12px 16px;">
      <!-- 欢迎引导 -->
      <div v-if="showWelcome && aiStore.messages.length === 0" class="empty-state" style="padding-top: 40px;">
        <LucideIcon name="Bot" :size="56" style="margin-bottom: 12px;" />
        <div style="font-size: 18px; font-weight: 600; margin-bottom: 8px;">你好！我是你的 AI 备考助手</div>
        <div style="font-size: 14px; color: var(--muted); margin-bottom: 20px; max-width: 300px; text-align: center;">
          可以分析你的备考数据、解析错题、制定复习计划。
          <LucideIcon name="Lock" :size="14" style="display: inline;" /> 你的 API Key 仅存储在本地，不会上传至任何服务器。
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px; width: 100%; max-width: 320px;">
          <button
            v-for="prompt in quickPrompts"
            :key="prompt"
            class="btn btn-ghost"
            style="border: 1px solid var(--rule); border-radius: var(--radius-md); font-size: 14px; text-align: left; justify-content: flex-start;"
            @click="quickSend(prompt)"
          >
            {{ prompt }}
          </button>
        </div>
      </div>

      <!-- 消息列表 -->
      <div v-for="(msg, i) in aiStore.currentMessages" :key="i" style="margin-bottom: 12px;">
        <div :style="{
          display: 'flex',
          justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
        }">
          <div :style="{
            maxWidth: '80%',
            padding: '10px 14px',
            borderRadius: '16px',
            fontSize: '15px',
            lineHeight: '1.6',
            background: msg.role === 'user' ? 'var(--accent)' : 'var(--bg2)',
            color: msg.role === 'user' ? 'white' : 'var(--ink)',
            border: msg.role === 'user' ? 'none' : '1px solid var(--rule)',
            borderBottomRightRadius: msg.role === 'user' ? '4px' : '16px',
            borderBottomLeftRadius: msg.role === 'user' ? '16px' : '4px',
          }">
            <div v-if="msg.role === 'assistant'" v-html="renderMarkdown(msg.content)"></div>
            <div v-else style="white-space: pre-wrap;">{{ msg.content }}</div>
            <div v-if="msg.isStreaming" style="display: inline-block; width: 8px; height: 16px; background: var(--accent); animation: blink 0.8s infinite; margin-left: 2px;"></div>
          </div>
        </div>
        <div v-if="msg.role !== 'system'" :style="{
          fontSize: '11px',
          color: 'var(--muted)',
          marginTop: '4px',
          textAlign: msg.role === 'user' ? 'right' : 'left',
          padding: '0 4px',
        }">
          {{ msg.isStreaming ? '生成中...' : formatTime(Date.now()) }}
        </div>
      </div>
    </div>

    <!-- 输入栏 -->
    <div style="padding: 8px 12px; padding-bottom: max(var(--safe-bottom), 8px); border-top: 0.5px solid var(--rule); background: var(--bg);">
      <div style="display: flex; gap: 8px; align-items: flex-end;">
        <textarea
          v-model="inputText"
          class="form-input"
          style="flex: 1; min-height: 44px; max-height: 120px; border-radius: 22px; padding: 12px 16px; resize: none;"
          placeholder="输入消息..."
          @keydown.enter.exact.prevent="send"
          :disabled="aiStore.streaming"
        ></textarea>
        <button
          v-if="!aiStore.streaming"
          class="btn btn-primary"
          style="width: 44px; height: 44px; border-radius: 50%; padding: 0; flex-shrink: 0;"
          @click="send"
          :disabled="!inputText.trim()"
        >
          <LucideIcon name="ArrowUp" :size="22" />
        </button>
        <button
          v-else
          class="btn btn-danger"
          style="width: 44px; height: 44px; border-radius: 50%; padding: 0; flex-shrink: 0;"
          @click="stop"
        >
          <LucideIcon name="Square" :size="18" />
        </button>
      </div>
    </div>

    <style>
      @keyframes blink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0; }
      }
    </style>
  </div>
</template>
