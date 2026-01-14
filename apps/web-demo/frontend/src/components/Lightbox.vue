<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'

const props = defineProps<{
  src: string
  alt?: string
}>()

const emit = defineEmits<{
  close: []
}>()

const isZoomed = ref(false)
const scale = ref(1)

function toggleZoom() {
  isZoomed.value = !isZoomed.value
  scale.value = isZoomed.value ? 2 : 1
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    emit('close')
  }
}

function handleWheel(e: WheelEvent) {
  e.preventDefault()
  const delta = e.deltaY > 0 ? -0.1 : 0.1
  scale.value = Math.min(Math.max(scale.value + delta, 0.5), 4)
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  document.body.style.overflow = 'hidden'
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="lightbox">
      <div
        class="fixed inset-0 z-[9999] flex items-center justify-center"
        @click.self="$emit('close')"
      >
        <!-- Backdrop -->
        <div class="absolute inset-0 bg-black/90 backdrop-blur-sm"></div>

        <!-- Content -->
        <div class="relative z-10 max-w-[90vw] max-h-[90vh]">
          <!-- Close button -->
          <button
            @click="$emit('close')"
            class="absolute -top-12 right-0 text-white/80 hover:text-white text-3xl transition-colors"
            title="关闭 (Esc)"
          >
            ✕
          </button>

          <!-- Image -->
          <img
            :src="src"
            :alt="alt || '图片预览'"
            :style="{ transform: `scale(${scale})` }"
            class="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl cursor-zoom-in transition-transform duration-200"
            :class="{ 'cursor-zoom-out': isZoomed }"
            @click="toggleZoom"
            @wheel="handleWheel"
          />

          <!-- Caption -->
          <p
            v-if="alt"
            class="absolute -bottom-10 left-0 right-0 text-center text-white/70 text-sm"
          >
            {{ alt }}
          </p>

          <!-- Controls hint -->
          <div class="absolute -bottom-10 right-0 text-white/50 text-xs">
            点击缩放 · 滚轮调整 · Esc 关闭
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lightbox-enter-active,
.lightbox-leave-active {
  transition: all 0.3s ease;
}

.lightbox-enter-from,
.lightbox-leave-to {
  opacity: 0;
}

.lightbox-enter-from img,
.lightbox-leave-to img {
  transform: scale(0.9);
}
</style>
