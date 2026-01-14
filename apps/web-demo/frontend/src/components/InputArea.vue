<script setup lang="ts">
import { ref, computed } from 'vue'
import { useChatStore } from '../stores/chat'
import { useSSE } from '../composables/useSSE'
import { formatFileSize } from '../utils/format'

const chatStore = useChatStore()
const { startQuery, stopQuery } = useSSE()

const inputText = ref('')
const inputRef = ref<HTMLTextAreaElement | null>(null)
const isDragOver = ref(false)

const isInputEmpty = computed(() => !inputText.value.trim() && chatStore.uploadedFiles.length === 0)

async function handleSubmit() {
  const query = inputText.value.trim()
  if (!query && chatStore.uploadedFiles.length === 0) return

  // Copied by value as we will clear the store
  const files = [...chatStore.uploadedFiles]

  // Add user message to UI
  // If we have files but no text, we can show empty text with files
  const displayContent = query 
  chatStore.addUserMessage(displayContent, files.length > 0 ? files : undefined)

  // Build prompt for backend
  let messageContent = query
  if (files.length > 0) {
    let fileInfos = ''
    files.forEach(file => {
      const fileUrl = file.url || file.path
      fileInfos += `\n\n[已上传文件: ${file.filename} (URL: ${fileUrl})]`
    })

    if (!query) {
      if (files.length === 1) {
        messageContent = `请分析这个文件: ${files[0].filename}${fileInfos}`
      } else {
        messageContent = `请分析这些文件${fileInfos}`
      }
    } else {
      messageContent = `${query}${fileInfos}`
    }
  }

  // Clear input and files
  inputText.value = ''
  chatStore.clearUploadedFiles()

  // Start query
  try {
    // Pass the first file's path as legacy support? 
    // Backend seems to read prompt for file details primarily now.
    // We won't pass filePath argument to startQuery as main logic is in prompt (server.py behavior verified).
    // Actually server.py doesn't even use the `file_path` query param for anything critical in our analysis.
    await startQuery(messageContent)
  } catch (error) {
    console.error('Query failed:', error)
  }

  // Clear uploaded files is already done above.
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSubmit()
  }
}

async function handleFileUpload(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  try {
    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    })
    const data = await response.json()

    if (data.success) {
      chatStore.addUploadedFile({
        filename: data.filename,
        path: data.path,
        size: file.size,
        type: file.type,
        url: data.url,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
      })
    }
  } catch (error) {
    console.error('Upload failed:', error)
  }
}

function handleFileInput(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files && input.files.length > 0) {
    // Handle all files concurrently
    Array.from(input.files).forEach(file => {
      handleFileUpload(file)
    })
    // Reset input so same file selection works again
    input.value = ''
  }
}

function handleDrop(e: DragEvent) {
  isDragOver.value = false
  if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
    Array.from(e.dataTransfer.files).forEach(file => {
      handleFileUpload(file)
    })
  }
}

function removeFile(path: string) {
  chatStore.removeUploadedFile(path)
}
</script>

<template>
  <footer class="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
    <div class="max-w-3xl mx-auto">
      <!-- File Previews (Horizontal Scroll) -->
      <Transition name="slide-up">
        <div
          v-if="chatStore.uploadedFiles.length > 0"
          class="mb-3 flex overflow-x-auto gap-3 py-1 scrollbar-thin"
        >
          <div
            v-for="file in chatStore.uploadedFiles"
            :key="file.path"
            class="flex items-center gap-2 p-2 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0 border border-slate-200 dark:border-slate-700 max-w-[200px]"
          >
            <!-- Preview Image or Icon -->
            <div class="w-10 h-10 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center overflow-hidden shrink-0">
              <img
                v-if="file.previewUrl"
                :src="file.previewUrl"
                class="w-full h-full object-cover"
              />
              <span v-else class="text-xl">📄</span>
            </div>

            <!-- File Info -->
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium text-slate-900 dark:text-white truncate" :title="file.filename">
                {{ file.filename }}
              </div>
              <div class="text-xs text-slate-500 dark:text-slate-400">
                {{ formatFileSize(file.size) }}
              </div>
            </div>

            <!-- Remove Button -->
            <button
              @click="removeFile(file.path)"
              class="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-500"
            >
              ✕
            </button>
          </div>
        </div>
      </Transition>

      <!-- Input Area -->
      <div
        class="input-container"
        :class="{ 'ring-2 ring-primary-500': isDragOver }"
        @dragover.prevent="isDragOver = true"
        @dragleave="isDragOver = false"
        @drop.prevent="handleDrop"
      >
        <!-- Upload Button -->
        <label class="btn-icon cursor-pointer shrink-0">
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx"
            multiple
            class="hidden"
            @change="handleFileInput"
          />
          <span class="text-xl">📎</span>
        </label>

        <!-- Text Input -->
        <textarea
          ref="inputRef"
          v-model="inputText"
          placeholder="输入问题... 支持拖拽上传多个文件"
          rows="1"
          class="flex-1 resize-none bg-transparent border-none focus:ring-0 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-[15px] leading-relaxed max-h-32 overflow-y-auto"
          @keydown="handleKeydown"
        ></textarea>

        <!-- Stop Button -->
        <button
          v-if="chatStore.isLoading"
          @click="stopQuery"
          class="btn-icon shrink-0 bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30 transition-all"
          title="停止生成"
        >
          <span class="font-bold">■</span>
          <span class="ml-1 font-medium">停止</span>
        </button>

        <!-- Send Button -->
        <button
          v-else
          @click="handleSubmit"
          :disabled="isInputEmpty"
          class="btn-primary shrink-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
        >
          <span>发送</span>
        </button>
      </div>

      <!-- Disclaimer -->
      <p class="text-center text-xs text-slate-400 dark:text-slate-500 mt-3">
        MiroFlow 由内部 LLM 驱动，结果仅供参考
      </p>
    </div>
  </footer>
</template>

<style scoped>
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.2s ease-out;
}

.slide-up-enter-from,
.slide-up-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

textarea {
  field-sizing: content;
}
</style>
