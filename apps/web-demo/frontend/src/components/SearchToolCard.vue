<script setup lang="ts">
import { computed } from 'vue'
import type { ThinkingStep } from '../stores/chat'
import ToolResult from './ToolResult.vue'

const props = defineProps<{
  step: ThinkingStep
}>()

const query = computed(() => {
  if (!props.step.toolInput) return ''
  const input = props.step.toolInput
  if ('query' in input) return input.query as string
  return ''
})
</script>

<template>
  <div class="search-tool-card mt-3 mb-4 pl-1">
    <!-- Query Header -->
    <div class="flex items-center gap-3 text-slate-900 dark:text-slate-100 mb-2">
       <span class="text-base">🔍</span>
       <div class="font-medium text-[15px]">
          搜索: "{{ query }}"
       </div>
    </div>

    <!-- Loading -->
    <div v-if="step.status === 'running'" class="ml-8 mt-2 text-slate-500 text-sm flex items-center gap-2">
       <div class="flex items-center gap-2">
            <svg class="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>正在查找相关信息...</span>
       </div>
    </div>

    <!-- Results -->
    <div v-else-if="step.status === 'done' && step.toolResult" class="ml-8">
       <ToolResult :tool-name="step.toolName || ''" :result="step.toolResult" />
    </div>
  </div>
</template>
