<script setup lang="ts">
import { ref } from 'vue'
import { useSettingsStore } from '../stores/settings'
import { useChatStore } from '../stores/chat'
import SettingsPanel from './SettingsPanel.vue'

const settingsStore = useSettingsStore()
const chatStore = useChatStore()

const showHistory = ref(false)
const showSettings = ref(false)
const conversations = ref<any[]>([])

function getThemeIcon() {
  switch (settingsStore.themeMode) {
    case 'light': return '☀️'
    case 'dark': return '🌙'
    default: return '💻'
  }
}

async function toggleHistory() {
  if (!showHistory.value) {
    conversations.value = await chatStore.listConversations()
  }
  showHistory.value = !showHistory.value
}

async function loadConversation(id: string) {
  await chatStore.loadConversation(id)
  showHistory.value = false
}

function startNew() {
  chatStore.startNewConversation()
  showHistory.value = false
}

async function deleteConversation(id: string, event: Event) {
  event.stopPropagation()
  await chatStore.deleteConversation(id)
  conversations.value = await chatStore.listConversations()
}

function formatDate(date: Date | string) {
  const d = new Date(date)
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>

<template>
  <header class="sticky top-0 z-50 glass-card border-b border-white/10 dark:border-slate-700/50">
    <div class="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
      <!-- Logo -->
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-lg shadow-lg shadow-primary-500/30">
          🧠
        </div>
        <div>
          <h1 class="text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
            MiroFlow
          </h1>
          <p class="text-xs text-slate-500 dark:text-slate-400 -mt-0.5">
            DeepResearch
          </p>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex items-center gap-2">
        <!-- New Chat -->
        <button
          @click="startNew"
          class="btn-icon"
          title="新对话"
        >
          <span class="text-lg">➕</span>
        </button>

        <!-- History -->
        <button
          @click="toggleHistory"
          class="btn-icon"
          :class="{ 'bg-slate-200 dark:bg-slate-700': showHistory }"
          title="历史记录"
        >
          <span class="text-lg">📜</span>
        </button>

        <!-- Settings -->
        <button
          @click="showSettings = true"
          class="btn-icon"
          title="设置"
        >
          <span class="text-lg">⚙️</span>
        </button>

        <!-- Debug Export -->
        <button
          @click="chatStore.exportDebugData()"
          class="btn-icon"
          title="导出调试数据"
        >
          <span class="text-lg">🐞</span>
        </button>

        <!-- Theme Toggle -->
        <button
          @click="settingsStore.toggleTheme()"
          class="btn-icon"
          :title="`当前: ${settingsStore.themeMode}`"
        >
          <span class="text-lg">{{ getThemeIcon() }}</span>
        </button>

        <!-- Badge -->
        <span class="px-2 py-1 text-xs font-medium bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 rounded-full">
          Private
        </span>
      </div>
    </div>

    <!-- History Dropdown -->
    <Transition name="slide-down">
      <div
        v-if="showHistory"
        class="absolute left-0 right-0 top-full bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shadow-lg max-h-80 overflow-y-auto"
      >
        <div class="max-w-5xl mx-auto p-4">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-semibold text-slate-900 dark:text-white">历史对话</h3>
            <button
              v-if="conversations.length > 0"
              @click="chatStore.clearAllHistory(); conversations = []"
              class="text-xs text-red-500 hover:text-red-600"
            >
              清除全部
            </button>
          </div>

          <div v-if="conversations.length === 0" class="text-center py-8 text-slate-500 dark:text-slate-400">
            暂无历史对话
          </div>

          <div v-else class="space-y-2">
            <div
              v-for="conv in conversations"
              :key="conv.id"
              @click="loadConversation(conv.id)"
              class="flex items-center justify-between p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors group"
              :class="{ 'bg-primary-50 dark:bg-primary-900/20': conv.id === chatStore.conversationId }"
            >
              <div class="flex-1 min-w-0">
                <div class="font-medium text-slate-900 dark:text-white truncate">
                  {{ conv.title }}
                </div>
                <div class="text-xs text-slate-500 dark:text-slate-400">
                  {{ formatDate(conv.updatedAt) }} · {{ conv.messages.length }} 条消息
                </div>
              </div>
              <button
                @click="deleteConversation(conv.id, $event)"
                class="p-1 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                title="删除"
              >
                🗑️
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Settings Panel -->
    <SettingsPanel
      v-if="showSettings"
      @close="showSettings = false"
    />
  </header>
</template>

<style scoped>
.slide-down-enter-active,
.slide-down-leave-active {
  transition: all 0.2s ease-out;
}

.slide-down-enter-from,
.slide-down-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
