<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{
  toolName: string
  result: any
}>()

interface SearchResult {
  index: string
  title: string
  url: string
  source: string
  snippet: string
  date: string
}

interface PythonImage {
  alt: string
  src: string
}

// Result Parsing
const parsedResult = computed(() => {
  if (!props.result) return null
  const resultStr = String(props.result)

  // 1. Search Results
  if (isSearchTool.value) {
    try {
      // Remove internal data markers
      const cleanStr = resultStr.replace(/===REFS_DATA_START===[\s\S]*?===REFS_DATA_END===\n\n/, '')
      const lines = cleanStr.split('\n').filter(line => line.trim())
      
      const blocks: SearchResult[] = []
      let current: Partial<SearchResult> | null = null

      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed.includes('共找到') && trimmed.includes('条结果')) continue

        // New result start: [1] or 1.
        const newMatch = trimmed.match(/^[\[（]?(\d+)[\]）]?[\.\、:：]?\s*(.*)/)
        if (newMatch) {
          if (current) blocks.push(current as SearchResult)
          current = {
            index: newMatch[1],
            title: newMatch[2].replace(/^(标题|URL)[:：]\s*/, '').trim(),
            url: '',
            source: '',
            snippet: '',
            date: ''
          }
          continue
        }

        if (!current) continue

        if (trimmed.startsWith('标题:') || trimmed.startsWith('标题：')) {
           current.title = trimmed.replace(/^标题[:：]\s*/, '').trim()
        } else if (trimmed.match(/^(URL|链接)[:：]/)) {
           current.url = trimmed.replace(/^(URL|链接)[:：]\s*/, '').trim()
        } else if (trimmed.match(/^(来源|网站)[:：]/)) {
           current.source = trimmed.replace(/^(来源|网站)[:：]\s*/, '').trim()
        } else if (trimmed.match(/^(日期)[:：]/)) {
           current.date = trimmed.replace(/^日期[:：]\s*/, '').trim()
        } else if (trimmed.match(/^(摘要|内容)[:：]/)) {
           current.snippet = trimmed.replace(/^(摘要|内容)[:：]\s*/, '').trim()
        }
      }
      if (current) blocks.push(current as SearchResult)
      
      return blocks.length > 0 ? blocks : cleanStr
    } catch {
      return resultStr
    }
  }

  // 2. Ref Details
  if (props.toolName === 'get_ref_detail') {
    try {
      const lines = resultStr.split('\n')
      let title = '', source = '', date = '', snippet = '', url = ''
      let inSnippet = false

      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed.match(/^\[\d+\]/)) {
            title = trimmed.replace(/^\[\d+\]\s*/, '')
        } else if (trimmed.startsWith('来源:')) {
            const match = trimmed.match(/来源:\s*(.+?)(?:\s*\(([^)]+)\))?$/)
            if (match) {
                source = match[1] || ''
                date = match[2] || ''
            }
        } else if (trimmed.startsWith('完整摘要:')) {
            inSnippet = true
            snippet = trimmed.replace('完整摘要:', '').trim()
        } else if (trimmed.startsWith('链接:')) {
            inSnippet = false
            url = trimmed.replace('链接:', '').trim()
        } else if (inSnippet) {
            snippet += (snippet ? '\n' : '') + line
        }
      }
      return { title, source, date, snippet, url }
    } catch {
      return resultStr
    }
  }

  // 3. Python Execution
  if (['execute_python', 'run_python_code', 'python_execute'].includes(props.toolName)) {
      // Extract images
      const imagePattern = /!\[([^\]]*)\]\((data:image\/[^)]+)\)/g
      const images: PythonImage[] = []
      let match
      while ((match = imagePattern.exec(resultStr)) !== null) {
          images.push({ alt: match[1], src: match[2] })
      }

      let textContent = resultStr.replace(imagePattern, '').trim()
      
      // Extract stdout
      const stdoutMatch = textContent.match(/\*\*输出\*\*:\s*```\n?([\s\S]*?)\n?```/)
      const stdout = stdoutMatch ? stdoutMatch[1].trim() : ''
      textContent = textContent.replace(/\*\*输出\*\*:\s*```[\s\S]*?```/, '').trim()
      
      return { stdout, images, raw: textContent }
  }

  return resultStr
})

// Helpers
const isSearchTool = computed(() => 
  ['web_search', 'baidu_search', 'google_search'].includes(props.toolName)
)

const expandedItems = ref<Set<string>>(new Set())
const toggleItem = (idx: string) => {
  if (expandedItems.value.has(idx)) expandedItems.value.delete(idx)
  else expandedItems.value.add(idx)
}

const showRefDetail = ref(false)

const openLink = (url: string) => {
  if (url) window.open(url, '_blank')
}

const getDomain = (url: string) => {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}
</script>

<template>
  <div class="tool-result-container text-sm mt-2">
    
    <!-- Search Results -->
    <div v-if="isSearchTool && Array.isArray(parsedResult)" class="space-y-2">
      <!-- Result Count Info -->
      <div class="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 mb-2 px-1">
        <span class="text-base">≣</span>
        <span>找到 {{ parsedResult.length }} 个结果</span>
      </div>

      <div 
        v-for="(item, idx) in parsedResult" 
        :key="idx"
        class="group border border-slate-100 dark:border-slate-800 rounded-lg p-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-200 dark:hover:border-slate-700 transition-all cursor-pointer"
        @click="toggleItem(String(idx))"
      >
        <div class="flex items-start gap-3">
           <!-- Favicon / Icon -->
           <div class="shrink-0 mt-0.5 w-4 h-4 rounded-sm overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
             <img 
               v-if="item.url" 
               :src="`https://www.google.com/s2/favicons?domain=${getDomain(item.url)}&sz=32`" 
               class="w-full h-full object-cover"
               @error="(e) => (e.target as HTMLImageElement).style.display = 'none'"
             />
             <span v-else class="text-[10px] leading-none text-slate-400">📄</span>
           </div>

           <!-- Content -->
           <div class="flex-1 min-w-0">
             <div class="text-sm font-medium text-slate-800 dark:text-slate-200 line-clamp-1 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
               {{ item.title }}
             </div>
             <div class="text-xs text-slate-400 dark:text-slate-500 mt-0.5 flex items-center gap-2 line-clamp-1">
                <span>{{ item.source }}</span>
                <span v-if="item.date" class="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                <span v-if="item.date">{{ item.date }}</span>
             </div>
           </div>
           
           <span class="text-slate-300 dark:text-slate-600 text-xs transform transition-transform group-hover:text-slate-500" :class="{'rotate-180': expandedItems.has(String(idx))}">▼</span>
        </div>
        
        <div v-show="expandedItems.has(String(idx))" class="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/50 pl-7">
           <div class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{{ item.snippet }}</div>
           <div v-if="item.url" class="mt-2 text-xs">
              <a :href="item.url" target="_blank" class="text-primary-500 hover:underline break-all flex items-center gap-1" @click.stop>
                <span>🔗</span> {{ item.url }}
              </a>
           </div>
        </div>
      </div>
    </div>

    <!-- Ref Detail -->
    <div v-else-if="toolName === 'get_ref_detail' && typeof parsedResult === 'object'" class="border border-primary-200 dark:border-primary-800/30 bg-primary-50/50 dark:bg-primary-900/10 rounded-lg overflow-hidden">
        <div 
          class="p-3 flex items-start gap-2 cursor-pointer hover:bg-primary-100/50 dark:hover:bg-primary-900/20 transition-colors"
          @click="showRefDetail = !showRefDetail"
        >
           <span class="text-lg">📖</span>
           <div class="flex-1">
              <div class="font-medium text-slate-900 dark:text-white">{{ parsedResult.title }}</div>
              <div class="text-xs text-primary-600 dark:text-primary-400 mt-1 flex justify-between">
                 <span>{{ parsedResult.source }} {{ parsedResult.date ? `(${parsedResult.date})` : '' }}</span>
                 <span class="opacity-80">{{ showRefDetail ? '点击收起' : '点击展开完整内容' }}</span>
              </div>
           </div>
        </div>
        <div v-show="showRefDetail" class="p-3 bg-white dark:bg-slate-900 border-t border-primary-100 dark:border-primary-800/30">
            <pre class="whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300">{{ parsedResult.snippet }}</pre>
            <div v-if="parsedResult.url" class="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-right">
               <a :href="parsedResult.url" target="_blank" class="text-xs text-primary-500 hover:underline">🔗 查看原文</a>
            </div>
        </div>
    </div>

    <!-- Python Result -->
    <div v-else-if="parsedResult && typeof parsedResult === 'object' && 'stdout' in parsedResult">
        <div v-if="parsedResult.stdout" class="bg-slate-900 text-slate-200 p-3 rounded-lg font-mono text-xs overflow-x-auto mb-2">
            <div class="text-slate-500 mb-1 select-none">STDOUT:</div>
            {{ parsedResult.stdout }}
        </div>
        <div v-if="parsedResult.images && parsedResult.images.length" class="grid grid-cols-2 gap-2 my-2">
            <div v-for="(img, i) in parsedResult.images" :key="i" class="relative group cursor-zoom-in">
                <img :src="img.src" :alt="img.alt" class="rounded border border-slate-200 dark:border-slate-700 w-full" @click="openLink(img.src)"/>
            </div>
        </div>
        <div v-if="parsedResult.raw" class="whitespace-pre-wrap text-slate-600 dark:text-slate-400">{{ parsedResult.raw }}</div>
    </div>

    <!-- Fallback -->
    <div v-else class="bg-slate-100 dark:bg-slate-800 p-2 rounded text-xs font-mono overflow-x-auto whitespace-pre-wrap text-slate-600 dark:text-slate-300 max-h-60 overflow-y-auto">
       {{ String(result) }}
    </div>

  </div>
</template>
