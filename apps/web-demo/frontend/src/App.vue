<script setup lang="ts">
import { ref, provide, readonly } from 'vue'
import { useChatStore } from './stores/chat'
import { useSettingsStore } from './stores/settings'
import Header from './components/Header.vue'
import ChatContainer from './components/ChatContainer.vue'
import InputArea from './components/InputArea.vue'
import Lightbox from './components/Lightbox.vue'

const chatStore = useChatStore()
const settingsStore = useSettingsStore()

// Initialize theme on mount
settingsStore.applyTheme()
settingsStore.applyFontSize()

// Lightbox state
const lightboxImage = ref<{ src: string; alt?: string } | null>(null)

function openLightbox(src: string, alt?: string) {
  lightboxImage.value = { src, alt }
}

function closeLightbox() {
  lightboxImage.value = null
}

// Provide lightbox functions to children
provide('openLightbox', openLightbox)

// Listen for image clicks in markdown content
function handleGlobalClick(e: MouseEvent) {
  const target = e.target as HTMLElement
  if (target.tagName === 'IMG' && target.closest('.markdown-content')) {
    const img = target as HTMLImageElement
    openLightbox(img.src, img.alt)
  }
}
</script>

<template>
  <div
    class="flex flex-col h-screen bg-[var(--color-bg-primary)]"
    @click="handleGlobalClick"
  >
    <!-- Header -->
    <Header />

    <!-- Chat Container -->
    <ChatContainer class="flex-1 overflow-hidden" />

    <!-- Input Area -->
    <InputArea />

    <!-- Lightbox -->
    <Lightbox
      v-if="lightboxImage"
      :src="lightboxImage.src"
      :alt="lightboxImage.alt"
      @close="closeLightbox"
    />
  </div>
</template>
