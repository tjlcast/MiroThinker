import { defineStore } from 'pinia'
import { ref, watch, computed } from 'vue'
import { useStorage } from '@vueuse/core'

export type ThemeMode = 'light' | 'dark' | 'system'
export type FontSize = 'small' | 'medium' | 'large'
export type SendShortcut = 'enter' | 'ctrl-enter'

export const useSettingsStore = defineStore('settings', () => {
    // === Appearance Settings ===
    const themeMode = useStorage<ThemeMode>('miroflow-theme', 'system')
    const fontSize = useStorage<FontSize>('miroflow-font-size', 'medium')
    const accentColor = useStorage<string>('miroflow-accent-color', '#10b981')

    // === Behavior Settings ===
    const showThinkingByDefault = useStorage('miroflow-show-thinking', true)
    const enableTypewriterEffect = useStorage('miroflow-typewriter', true)
    const sendShortcut = useStorage<SendShortcut>('miroflow-send-shortcut', 'enter')
    const autoScrollToBottom = useStorage('miroflow-auto-scroll', true)

    // === Advanced Settings ===
    const enableSoundEffects = useStorage('miroflow-sound-effects', false)
    const maxHistoryItems = useStorage('miroflow-max-history', 50)

    // Runtime state
    const isDark = ref(false)

    // Computed
    const fontSizeLabel = computed(() => {
        const labels = { small: '小', medium: '中', large: '大' }
        return labels[fontSize.value]
    })

    const themeModeLabel = computed(() => {
        const labels = { light: '亮色', dark: '暗色', system: '跟随系统' }
        return labels[themeMode.value]
    })

    // Apply theme
    function applyTheme() {
        if (themeMode.value === 'system') {
            isDark.value = window.matchMedia('(prefers-color-scheme: dark)').matches
        } else {
            isDark.value = themeMode.value === 'dark'
        }

        if (isDark.value) {
            document.documentElement.classList.add('dark')
        } else {
            document.documentElement.classList.remove('dark')
        }
    }

    // Apply font size
    function applyFontSize() {
        const sizes = {
            small: '14px',
            medium: '16px',
            large: '18px',
        }
        document.documentElement.style.fontSize = sizes[fontSize.value]
    }

    // Apply accent color
    function applyAccentColor() {
        document.documentElement.style.setProperty('--color-accent', accentColor.value)
        // Generate lighter/darker variants
        document.documentElement.style.setProperty('--color-accent-hover', adjustColor(accentColor.value, -20))
    }

    function adjustColor(hex: string, percent: number): string {
        const num = parseInt(hex.replace('#', ''), 16)
        const amt = Math.round(2.55 * percent)
        const R = (num >> 16) + amt
        const G = (num >> 8 & 0x00FF) + amt
        const B = (num & 0x0000FF) + amt
        return '#' + (0x1000000 +
            (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
            (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
            (B < 255 ? B < 1 ? 0 : B : 255)
        ).toString(16).slice(1)
    }

    // Watch for changes
    watch(themeMode, applyTheme, { immediate: true })
    watch(fontSize, applyFontSize, { immediate: true })
    watch(accentColor, applyAccentColor, { immediate: true })

    // Listen for system theme changes
    if (typeof window !== 'undefined') {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
            if (themeMode.value === 'system') {
                applyTheme()
            }
        })
    }

    function setTheme(mode: ThemeMode) {
        themeMode.value = mode
    }

    function toggleTheme() {
        const modes: ThemeMode[] = ['light', 'dark', 'system']
        const currentIndex = modes.indexOf(themeMode.value)
        themeMode.value = modes[(currentIndex + 1) % modes.length]
    }

    function setFontSize(size: FontSize) {
        fontSize.value = size
    }

    function setAccentColor(color: string) {
        accentColor.value = color
    }

    function resetToDefaults() {
        themeMode.value = 'system'
        fontSize.value = 'medium'
        accentColor.value = '#10b981'
        showThinkingByDefault.value = true
        enableTypewriterEffect.value = true
        sendShortcut.value = 'enter'
        autoScrollToBottom.value = true
        enableSoundEffects.value = false
        maxHistoryItems.value = 50
    }

    return {
        // Appearance
        themeMode,
        fontSize,
        accentColor,
        isDark,
        fontSizeLabel,
        themeModeLabel,
        // Behavior
        showThinkingByDefault,
        enableTypewriterEffect,
        sendShortcut,
        autoScrollToBottom,
        // Advanced
        enableSoundEffects,
        maxHistoryItems,
        // Actions
        setTheme,
        toggleTheme,
        setFontSize,
        setAccentColor,
        resetToDefaults,
        applyTheme,
        applyFontSize,
        applyAccentColor,
    }
})
