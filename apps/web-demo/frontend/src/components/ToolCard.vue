<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import type { ThinkingStep } from '../stores/chat'
import { getToolIcon, getToolDisplayName, escapeHtml } from '../utils/format'
import ToolResult from './ToolResult.vue'

const props = defineProps<{
  step: ThinkingStep
}>()

const isExpanded = ref(false)

// Auto-expand when status becomes running
watch(() => props.step.status, (newStatus) => {
  if (newStatus === 'running') {
    isExpanded.value = true
  }
}, { immediate: true })

const statusIcon = computed(() => {
  switch (props.step.status) {
    case 'running': return '⏳'
    case 'done': return '✅'
    case 'error': return '❌'
    default: return '⏸️'
  }
})

const toolIcon = computed(() => getToolIcon(props.step.toolName || ''))
const toolName = computed(() => getToolDisplayName(props.step.toolName || ''))

const inputPreview = computed(() => {
  if (!props.step.toolInput) return ''
  const input = props.step.toolInput
  if ('query' in input) return `"${input.query}"`
  if ('question' in input) return `"${(input.question as string).slice(0, 50)}..."`
  if ('code' in input) return '代码执行'
  return JSON.stringify(input).slice(0, 50)
})

const resultPreview = computed(() => {
  if (!props.step.toolResult) return ''
  const result = String(props.step.toolResult)
  if (result.length > 200) {
    return result.slice(0, 200) + '...'
  }
  return result
})
</script>

<template>
  <div class="tool-card">
    <!-- Header -->
    <div
      class="flex items-center justify-between cursor-pointer"
      @click="isExpanded = !isExpanded"
    >
      <div class="flex items-center gap-2">
        <span class="text-lg">{{ toolIcon }}</span>
        <span class="font-medium text-slate-900 dark:text-white">{{ toolName }}</span>
        <span
          v-if="inputPreview"
          class="text-sm text-slate-500 dark:text-slate-400 truncate max-w-[200px]"
        >
          {{ inputPreview }}
        </span>
      </div>
      <div class="flex items-center gap-2">
        <span
          :class="{
            'animate-pulse-soft': step.status === 'running'
          }"
        >{{ statusIcon }}</span>
        <span
          class="text-slate-400 transition-transform duration-200"
          :class="isExpanded ? 'rotate-180' : ''"
        >▼</span>
      </div>
    </div>

    <!-- Expanded Content -->
    <Transition name="slide">
      <div v-if="isExpanded" class="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-3">
        <!-- Loading State -->
        <div v-if="step.status === 'running'" class="flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm">
            <svg class="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>正在执行...</span>
          </div>
        </div>

        <!-- Result -->
        <div v-if="step.toolResult">
          <div class="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">结果</div>
          <ToolResult :tool-name="step.toolName || ''" :result="step.toolResult" />
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.slide-enter-active,
.slide-leave-active {
  transition: all 0.2s ease-out;
}

.slide-enter-from,
.slide-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
