<script setup lang="ts">
import { ref, computed } from 'vue'
import { useSettingsStore, type ThemeMode, type FontSize, type SendShortcut } from '../stores/settings'
import { useChatStore } from '../stores/chat'

const emit = defineEmits<{
  close: []
}>()

const settingsStore = useSettingsStore()
const chatStore = useChatStore()

const activeTab = ref<'appearance' | 'behavior' | 'data' | 'about'>('appearance')

// Preset accent colors
const accentColors = [
  { name: '翡翠绿', value: '#10b981' },
  { name: '天空蓝', value: '#0ea5e9' },
  { name: '靛蓝', value: '#6366f1' },
  { name: '紫罗兰', value: '#8b5cf6' },
  { name: '玫瑰红', value: '#f43f5e' },
  { name: '琥珀橙', value: '#f59e0b' },
]

// Theme options
const themeOptions: { value: ThemeMode; label: string; icon: string }[] = [
  { value: 'light', label: '亮色', icon: '☀️' },
  { value: 'dark', label: '暗色', icon: '🌙' },
  { value: 'system', label: '跟随系统', icon: '💻' },
]

// Font size options
const fontSizeOptions: { value: FontSize; label: string }[] = [
  { value: 'small', label: '小 (14px)' },
  { value: 'medium', label: '中 (16px)' },
  { value: 'large', label: '大 (18px)' },
]

// Send shortcut options
const sendShortcutOptions: { value: SendShortcut; label: string }[] = [
  { value: 'enter', label: 'Enter 发送' },
  { value: 'ctrl-enter', label: 'Ctrl + Enter 发送' },
]

// Export conversation
async function exportConversation() {
  const messages = chatStore.messages
  if (messages.length === 0) {
    alert('没有可导出的对话')
    return
  }

  let markdown = `# MiroFlow 对话记录\n\n导出时间: ${new Date().toLocaleString('zh-CN')}\n\n---\n\n`

  for (const msg of messages) {
    if (msg.role === 'user') {
      markdown += `## 👤 用户\n\n${msg.content}\n\n`
    } else {
      markdown += `## 🤖 助手\n\n${msg.content}\n\n`
    }
    markdown += `---\n\n`
  }

  const blob = new Blob([markdown], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `miroflow-chat-${Date.now()}.md`
  a.click()
  URL.revokeObjectURL(url)
}

// Clear all data
async function clearAllData() {
  if (confirm('确定要清除所有数据吗？这将删除所有对话历史和设置。')) {
    await chatStore.clearAllHistory()
    settingsStore.resetToDefaults()
    emit('close')
  }
}

// Keyboard shortcut info
const shortcuts = [
  { keys: 'Enter', action: '发送消息' },
  { keys: 'Shift + Enter', action: '换行' },
  { keys: 'Esc', action: '关闭弹窗 / 停止生成' },
  { keys: '点击图片', action: '全屏预览' },
]
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-[100] flex items-center justify-center p-4"
      @click.self="$emit('close')"
    >
      <!-- Backdrop -->
      <div class="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>

      <!-- Panel -->
      <div class="relative z-10 w-full max-w-2xl bg-white dark:bg-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-slide-up">
        <!-- Header -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 class="text-xl font-semibold text-slate-900 dark:text-white">设置</h2>
          <button
            @click="$emit('close')"
            class="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            ✕
          </button>
        </div>

        <!-- Tabs -->
        <div class="flex border-b border-slate-200 dark:border-slate-700">
          <button
            v-for="tab in [
              { id: 'appearance', label: '🎨 外观', value: 'appearance' },
              { id: 'behavior', label: '⚙️ 行为', value: 'behavior' },
              { id: 'data', label: '💾 数据', value: 'data' },
              { id: 'about', label: 'ℹ️ 关于', value: 'about' },
            ]"
            :key="tab.id"
            @click="activeTab = tab.value as typeof activeTab"
            class="flex-1 px-4 py-3 text-sm font-medium transition-colors"
            :class="activeTab === tab.value
              ? 'text-primary-600 dark:text-primary-400 border-b-2 border-primary-500'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- Content -->
        <div class="p-6 max-h-[60vh] overflow-y-auto">
          <!-- Appearance Tab -->
          <div v-if="activeTab === 'appearance'" class="space-y-6">
            <!-- Theme -->
            <div>
              <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">主题模式</label>
              <div class="flex gap-2">
                <button
                  v-for="option in themeOptions"
                  :key="option.value"
                  @click="settingsStore.setTheme(option.value)"
                  class="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 transition-all"
                  :class="settingsStore.themeMode === option.value
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'"
                >
                  <span class="text-xl">{{ option.icon }}</span>
                  <span class="text-sm font-medium text-slate-700 dark:text-slate-300">{{ option.label }}</span>
                </button>
              </div>
            </div>

            <!-- Font Size -->
            <div>
              <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">字体大小</label>
              <div class="flex gap-2">
                <button
                  v-for="option in fontSizeOptions"
                  :key="option.value"
                  @click="settingsStore.setFontSize(option.value)"
                  class="flex-1 px-4 py-3 rounded-xl border-2 transition-all text-sm font-medium"
                  :class="settingsStore.fontSize === option.value
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>

            <!-- Accent Color -->
            <div>
              <label class="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">主题色</label>
              <div class="flex gap-3 flex-wrap">
                <button
                  v-for="color in accentColors"
                  :key="color.value"
                  @click="settingsStore.setAccentColor(color.value)"
                  class="w-10 h-10 rounded-full transition-transform hover:scale-110"
                  :style="{ backgroundColor: color.value }"
                  :class="settingsStore.accentColor === color.value ? 'ring-2 ring-offset-2 ring-slate-400' : ''"
                  :title="color.name"
                ></button>
                <!-- Custom color -->
                <label class="w-10 h-10 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center cursor-pointer hover:border-slate-400 transition-colors">
                  <span class="text-slate-400">+</span>
                  <input
                    type="color"
                    :value="settingsStore.accentColor"
                    @input="(e) => settingsStore.setAccentColor((e.target as HTMLInputElement).value)"
                    class="w-0 h-0 opacity-0 absolute"
                  />
                </label>
              </div>
            </div>
          </div>

          <!-- Behavior Tab -->
          <div v-if="activeTab === 'behavior'" class="space-y-4">
            <!-- Toggle options -->
            <div
              v-for="option in [
                { key: 'showThinkingByDefault', label: '默认展开思考过程', desc: '新消息的思考过程默认展开显示' },
                { key: 'enableTypewriterEffect', label: '打字机效果', desc: '流式输出时逐字显示内容' },
                { key: 'autoScrollToBottom', label: '自动滚动到底部', desc: '新消息时自动滚动到底部' },
                { key: 'enableSoundEffects', label: '声音提示', desc: '消息完成时播放提示音' },
              ]"
              :key="option.key"
              class="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50"
            >
              <div>
                <div class="font-medium text-slate-900 dark:text-white">{{ option.label }}</div>
                <div class="text-sm text-slate-500 dark:text-slate-400">{{ option.desc }}</div>
              </div>
              <label class="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  :checked="(settingsStore as any)[option.key]"
                  @change="(e) => (settingsStore as any)[option.key] = (e.target as HTMLInputElement).checked"
                  class="sr-only peer"
                />
                <div class="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-500 peer-checked:bg-primary-500"></div>
              </label>
            </div>

            <!-- Send Shortcut -->
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50">
              <div class="font-medium text-slate-900 dark:text-white mb-2">发送快捷键</div>
              <div class="flex gap-2">
                <button
                  v-for="option in sendShortcutOptions"
                  :key="option.value"
                  @click="settingsStore.sendShortcut = option.value"
                  class="flex-1 px-3 py-2 rounded-lg text-sm transition-all"
                  :class="settingsStore.sendShortcut === option.value
                    ? 'bg-primary-500 text-white'
                    : 'bg-slate-200 dark:bg-slate-600 text-slate-600 dark:text-slate-300'"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>
          </div>

          <!-- Data Tab -->
          <div v-if="activeTab === 'data'" class="space-y-4">
            <!-- Export -->
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50">
              <div class="font-medium text-slate-900 dark:text-white mb-1">导出对话</div>
              <div class="text-sm text-slate-500 dark:text-slate-400 mb-3">将当前对话导出为 Markdown 文件</div>
              <button
                @click="exportConversation"
                class="btn-secondary"
              >
                📥 导出当前对话
              </button>
            </div>

            <!-- Clear History -->
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50">
              <div class="font-medium text-slate-900 dark:text-white mb-1">清除历史</div>
              <div class="text-sm text-slate-500 dark:text-slate-400 mb-3">删除所有保存的对话历史记录</div>
              <button
                @click="chatStore.clearAllHistory()"
                class="px-4 py-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
              >
                🗑️ 清除所有历史
              </button>
            </div>

            <!-- Reset Settings -->
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50">
              <div class="font-medium text-slate-900 dark:text-white mb-1">重置设置</div>
              <div class="text-sm text-slate-500 dark:text-slate-400 mb-3">将所有设置恢复为默认值</div>
              <button
                @click="settingsStore.resetToDefaults()"
                class="btn-secondary"
              >
                🔄 重置为默认
              </button>
            </div>

            <!-- Nuclear Option -->
            <div class="p-4 rounded-xl border-2 border-red-200 dark:border-red-900/50">
              <div class="font-medium text-red-600 dark:text-red-400 mb-1">⚠️ 清除所有数据</div>
              <div class="text-sm text-slate-500 dark:text-slate-400 mb-3">删除所有对话、历史和设置，恢复到初始状态</div>
              <button
                @click="clearAllData"
                class="px-4 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors"
              >
                清除所有数据
              </button>
            </div>
          </div>

          <!-- About Tab -->
          <div v-if="activeTab === 'about'" class="space-y-6">
            <!-- App Info -->
            <div class="text-center py-4">
              <div class="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-3xl shadow-lg shadow-primary-500/30 mb-4">
                🧠
              </div>
              <h3 class="text-xl font-semibold text-slate-900 dark:text-white">MiroFlow</h3>
              <p class="text-slate-500 dark:text-slate-400">DeepResearch Agent</p>
              <p class="text-sm text-slate-400 dark:text-slate-500 mt-2">Version 1.0.0</p>
            </div>

            <!-- Shortcuts -->
            <div>
              <h4 class="font-medium text-slate-900 dark:text-white mb-3">快捷键</h4>
              <div class="space-y-2">
                <div
                  v-for="shortcut in shortcuts"
                  :key="shortcut.keys"
                  class="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-700/50"
                >
                  <span class="text-slate-600 dark:text-slate-400">{{ shortcut.action }}</span>
                  <kbd class="px-2 py-1 bg-slate-200 dark:bg-slate-600 rounded text-sm font-mono text-slate-700 dark:text-slate-300">
                    {{ shortcut.keys }}
                  </kbd>
                </div>
              </div>
            </div>

            <!-- Tech Stack -->
            <div>
              <h4 class="font-medium text-slate-900 dark:text-white mb-3">技术栈</h4>
              <div class="flex flex-wrap gap-2">
                <span
                  v-for="tech in ['Vue 3', 'Vite', 'TailwindCSS', 'Pinia', 'TypeScript']"
                  :key="tech"
                  class="px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-full text-sm"
                >
                  {{ tech }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
