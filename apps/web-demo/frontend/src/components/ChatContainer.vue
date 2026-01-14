<script setup lang="ts">
import { ref, nextTick, watch } from 'vue'
import { useChatStore } from '../stores/chat'
import MessageBubble from './MessageBubble.vue'

const chatStore = useChatStore()
const containerRef = ref<HTMLElement | null>(null)

// Auto-scroll to bottom when new messages arrive
watch(
  () => chatStore.messages.length,
  async () => {
    await nextTick()
    if (containerRef.value) {
      containerRef.value.scrollTop = containerRef.value.scrollHeight
    }
  }
)

// Also scroll when content is streaming
watch(
  () => chatStore.lastMessage?.content,
  async () => {
    await nextTick()
    if (containerRef.value && chatStore.isStreaming) {
      containerRef.value.scrollTop = containerRef.value.scrollHeight
    }
  }
)
</script>

<template>
  <main
    ref="containerRef"
    class="flex-1 overflow-y-auto scrollbar-thin px-4 py-6"
  >
    <div class="max-w-3xl mx-auto space-y-6">
      <!-- Welcome Message -->
      <div
        v-if="!chatStore.hasMessages"
        class="flex flex-col items-center justify-center min-h-[60vh] text-center animate-fade-in"
      >
        <div class="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-4xl shadow-2xl shadow-primary-500/30 mb-6">
          🧠
        </div>
        <h2 class="text-2xl font-semibold text-slate-900 dark:text-white mb-2">
          欢迎使用 MiroFlow
        </h2>
        <p class="text-slate-600 dark:text-slate-400 max-w-md">
          输入您的问题，AI 将帮您搜索、分析和总结信息。支持上传图片和 PDF 文档。
        </p>

        <!-- Quick Actions -->
        <div class="flex flex-wrap justify-center gap-2 mt-8">
          <button class="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-sm text-slate-700 dark:text-slate-300 transition-colors">
            💡 帮我分析一个问题
          </button>
          <button class="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-sm text-slate-700 dark:text-slate-300 transition-colors">
            🔍 搜索最新资讯
          </button>
          <button class="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full text-sm text-slate-700 dark:text-slate-300 transition-colors">
            📄 解读一份文档
          </button>
        </div>
      </div>

      <!-- Messages -->
      <TransitionGroup name="message">
        <MessageBubble
          v-for="message in chatStore.messages"
          :key="message.id"
          :message="message"
        />
      </TransitionGroup>

      <!-- Loading Indicator -->
      <div
        v-if="chatStore.isLoading && !chatStore.isStreaming"
        class="flex items-center gap-3 text-slate-500 dark:text-slate-400 animate-fade-in"
      >
        <div class="spinner"></div>
        <span>思考中...</span>
      </div>
    </div>
  </main>
</template>

<style scoped>
.message-enter-active {
  animation: slideUp 0.3s ease-out;
}

.message-leave-active {
  animation: fadeOut 0.2s ease-out;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fadeOut {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
</style>
