<script setup lang="ts">
import { computed } from 'vue'
import { useChatStore } from '../stores/chat'
import { getSourceIcon } from '../utils/format'

const chatStore = useChatStore()

const references = computed(() => {
  return Object.values(chatStore.globalReferences).sort((a, b) => a.id - b.id)
})
</script>

<template>
  <div v-if="references.length > 0" class="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
    <h4 class="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
      📚 References
    </h4>

    <div class="grid gap-2">
      <a
        v-for="ref in references"
        :key="ref.id"
        :href="ref.url"
        target="_blank"
        rel="noopener noreferrer"
        class="search-result-card group"
      >
        <div class="flex items-start gap-3">
          <!-- Number Badge -->
          <span class="ref-badge shrink-0">{{ ref.id }}</span>

          <!-- Content -->
          <div class="flex-1 min-w-0">
            <!-- Title -->
            <div class="font-medium text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors line-clamp-1">
              {{ ref.title }}
            </div>

            <!-- Meta -->
            <div class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span>{{ getSourceIcon(ref.source) }}</span>
              <span>{{ ref.source }}</span>
              <span v-if="ref.date">• {{ ref.date }}</span>
            </div>

            <!-- Snippet -->
            <p class="text-sm text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
              {{ ref.snippet }}
            </p>
          </div>

          <!-- External Link Icon -->
          <span class="text-slate-400 group-hover:text-primary-500 transition-colors shrink-0">
            ↗
          </span>
        </div>
      </a>
    </div>
  </div>
</template>
