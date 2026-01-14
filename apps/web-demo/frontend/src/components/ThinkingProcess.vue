<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import type { ThinkingProcess as ThinkingProcessType, ThinkingStep } from '../stores/chat'
import { useChatStore } from '../stores/chat'
import { getToolIcon, getToolDisplayName } from '../utils/format'
import ToolCard from './ToolCard.vue'
import SearchToolCard from './SearchToolCard.vue'

// isSearchTool helper
const isSearchTool = (name?: string) => {
  return ['web_search', 'baidu_search', 'google_search'].includes(name || '')
}

const props = defineProps<{
  thinking: ThinkingProcessType
  messageId: string
}>()

const chatStore = useChatStore()

// Get message status
const message = computed(() => chatStore.messages.find(m => m.id === props.messageId))
const isStreaming = computed(() => message.value?.isStreaming || false)

// Initialize expanded state: defaults to false unless currently streaming
const isExpanded = ref(isStreaming.value)

// Auto-expand/collapse based on streaming status
watch(isStreaming, (newVal, oldVal) => {
  if (newVal) {
    // Started streaming -> expand
    isExpanded.value = true
  } else {
    // Stopped streaming -> collapse
    isExpanded.value = false
  }
})

function toggle() {
  isExpanded.value = !isExpanded.value
  // Optional: sync with store if needed, but UI state is usually ephemeral
}

function getStepCount() {
  return props.thinking.steps.filter(s => s.type === 'tool_call').length
}

function getRunningCount() {
  return props.thinking.steps.filter(s => s.status === 'running').length
}

const expandedSteps = ref(new Set<string>())
function toggleStep(id: string) {
  if (expandedSteps.value.has(id)) expandedSteps.value.delete(id)
  else expandedSteps.value.add(id)
}
</script>

<template>
  <div class="space-y-3">
    <!-- Toggle Button -->
    <button
      @click="toggle"
      class="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-400 transition-all duration-200"
    >
      <span
        class="transition-transform duration-200"
        :class="isExpanded ? 'rotate-90' : ''"
      >▶</span>
      <span>思考过程</span>
      <span class="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-700 rounded text-xs">
        {{ getStepCount() }} 步
      </span>
      <span
        v-if="getRunningCount() > 0"
        class="flex items-center gap-1 text-primary-600 dark:text-primary-400"
      >
        <span class="w-2 h-2 bg-primary-500 rounded-full animate-pulse"></span>
        进行中
      </span>
    </button>

    <!-- Timeline Content -->
    <Transition name="expand">
      <div v-if="isExpanded" class="pl-2 space-y-1">
        <div
          v-for="(step, index) in thinking.steps"
          :key="step.id"
          class="timeline-node"
          :class="{ 'active': step.status === 'running' }"
        >

          <div
            v-if="step.type === 'tool_call' && step.toolName === 'show_text'"
            class="text-sm text-slate-600 dark:text-slate-400 italic cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-2 rounded transition-colors group relative"
            @click="toggleStep(step.id)"
          >
             {{ expandedSteps.has(step.id) ? (step.toolInput?.text || '').replace(/<\/?think>/g, '') : ((step.toolInput?.text || '').replace(/<\/?think>/g, '').slice(0, 200) + ((step.toolInput?.text || '').length > 200 ? '...' : '')) }}
             <span v-if="(step.toolInput?.text || '').length > 200" class="absolute right-2 bottom-1 text-xs text-primary-500 opacity-0 group-hover:opacity-100 transition-opacity">
               {{ expandedSteps.has(step.id) ? '收起' : '展开' }}
             </span>
          </div>

          <SearchToolCard 
            v-else-if="step.type === 'tool_call' && isSearchTool(step.toolName)" 
            :step="step" 
          />

          <ToolCard 
            v-else-if="step.type === 'tool_call'" 
            :step="step" 
          />

          <div
            v-else-if="step.type === 'thinking' && step.content"
            class="text-sm text-slate-600 dark:text-slate-400 italic cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 p-2 rounded transition-colors group relative"
            @click="toggleStep(step.id)"
          >
            {{ expandedSteps.has(step.id) ? step.content : (step.content.slice(0, 200) + (step.content.length > 200 ? '...' : '')) }}
            <span v-if="step.content.length > 200" class="absolute right-2 bottom-1 text-xs text-primary-500 opacity-0 group-hover:opacity-100 transition-opacity">
               {{ expandedSteps.has(step.id) ? '收起' : '展开' }}
            </span>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.expand-enter-active,
.expand-leave-active {
  transition: all 0.3s ease-out;
  overflow: hidden;
}

.expand-enter-from,
.expand-leave-to {
  opacity: 0;
  max-height: 0;
}

.expand-enter-to,
.expand-leave-from {
  opacity: 1;
  max-height: 2000px;
}
</style>
