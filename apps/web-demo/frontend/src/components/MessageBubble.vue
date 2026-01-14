<script setup lang="ts">
import { computed, watch, onMounted } from 'vue'
import type { Message } from '../stores/chat'
import { useChatStore } from '../stores/chat'
import { renderMarkdown, formatTimestamp } from '../utils/format'
import { useTypewriter } from '../composables/useTypewriter'
import ThinkingProcess from './ThinkingProcess.vue'
import ReferenceList from './ReferenceList.vue'

const props = defineProps<{
  message: Message
}>()

const chatStore = useChatStore()

// Typewriter effect for streaming content
const typewriter = useTypewriter({ charDelay: 12 })

// Watch for content changes
watch(
  () => props.message.content,
  (newContent) => {
    // Update typewriter if we are streaming OR if we are still typing the previous chunk
    // This ensures that if the stream finishes but we have a final data chunk, we don't miss it.
    // We avoid updating for historical messages (neither streaming nor typing) to prevent re-typing effect.
    if (props.message.isStreaming || typewriter.isTyping.value) {
      typewriter.setContent(newContent)
    }
  },
  { immediate: true }
)

// When streaming ends, DO NOT finish immediately. Let it type out naturaly.
// Only finish if it takes too long or component unmounts (handled by typewriter)
watch(
  () => props.message.isStreaming,
  (isStreaming, wasStreaming) => {
    // If stream ended but we have content pending, let typewriter finish
    // Unless it's empty or error?
  }
)

// Display content: use typewriter if streaming OR still typing
const displayContent = computed(() => {
  // If historical message (not streaming and not typing), show full content
  if (!props.message.isStreaming && !typewriter.isTyping.value) {
    return props.message.content
  }
  // Otherwise show typewriter progress
  return typewriter.displayedText.value || props.message.content
})

const formattedContent = computed(() => {
  if (!displayContent.value) return ''
  return renderMarkdown(displayContent.value)
})

const hasReferences = computed(() => {
  return Object.keys(chatStore.globalReferences).length > 0 &&
         props.message.role === 'assistant' &&
         !props.message.isStreaming
})

const showCursor = computed(() => {
  return props.message.isStreaming && typewriter.isTyping.value
})
</script>

<template>
  <div
    class="animate-slide-up"
    :class="message.role === 'user' ? 'flex justify-end' : ''"
  >
    <!-- User Message -->
    <div
      v-if="message.role === 'user'"
      class="group relative max-w-[85%] sm:max-w-[75%] self-end bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-2xl rounded-tr-sm shadow-lg shadow-emerald-500/30 overflow-hidden"
    >
      <!-- User Uploaded Images -->
      <div v-if="message.files && message.files.length > 0" class="mb-2">
        <div v-for="file in message.files" :key="file.path">
          <img
            v-if="file.type.startsWith('image/')"
            :src="file.url || file.previewUrl"
            class="max-w-full sm:max-w-[300px] rounded-lg border border-white/20"
            alt="Uploaded image"
          />
          <div v-else class="flex items-center gap-2 p-2 bg-white/10 rounded-lg text-sm">
            <span>📄</span>
            <span>{{ file.filename }}</span>
          </div>
        </div>
      </div>

      <!-- Message Content -->
      <div v-if="message.content" class="p-4">
        <p class="whitespace-pre-wrap break-words">{{ message.content }}</p>
      </div>
    </div>

    <!-- Assistant Message -->
    <div v-else class="space-y-4">
      <!-- Thinking Process -->
      <ThinkingProcess
        v-if="message.thinking && message.thinking.steps.length > 0"
        :thinking="message.thinking"
        :message-id="message.id"
      />

      <!-- Main Content -->
      <div
        v-if="displayContent"
        class="message-assistant"
      >
        <div
          class="markdown-content"
          v-html="formattedContent"
        ></div>

        <!-- Typing cursor -->
        <span
          v-if="showCursor"
          class="typing-cursor"
        ></span>
      </div>

      <!-- References -->
      <ReferenceList v-if="hasReferences" />

      <!-- Timestamp -->
      <div
        v-if="!message.isStreaming"
        class="text-xs text-slate-400 dark:text-slate-500"
      >
        {{ formatTimestamp(message.timestamp) }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.typing-cursor {
  display: inline-block;
  width: 2px;
  height: 1.2em;
  background: var(--color-accent);
  margin-left: 2px;
  animation: blink 0.8s ease-in-out infinite;
  vertical-align: text-bottom;
}

@keyframes blink {
  0%, 50% {
    opacity: 1;
  }
  51%, 100% {
    opacity: 0;
  }
}
</style>
