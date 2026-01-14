import { ref, onUnmounted } from 'vue'

interface TypewriterOptions {
    /** Delay between characters in ms */
    charDelay?: number
    /** Initial delay before starting */
    initialDelay?: number
    /** Speed up factor when content arrives faster */
    catchUpMultiplier?: number
}

export function useTypewriter(options: TypewriterOptions = {}) {
    const {
        charDelay = 15,
        initialDelay = 0,
        catchUpMultiplier = 3
    } = options

    const displayedText = ref('')
    const targetText = ref('')
    const isTyping = ref(false)

    let animationFrame: number | null = null
    let lastUpdateTime = 0
    let currentIndex = 0

    function updateDisplay() {
        if (currentIndex >= targetText.value.length) {
            isTyping.value = false
            animationFrame = null
            return
        }

        const now = performance.now()
        const elapsed = now - lastUpdateTime

        // Calculate how many characters we should have displayed by now
        const bufferedChars = targetText.value.length - currentIndex

        // Adjust speed based on how far behind we are
        let actualDelay = charDelay
        if (bufferedChars > 50) {
            // Way behind, catch up fast
            actualDelay = charDelay / catchUpMultiplier
        } else if (bufferedChars > 20) {
            // Somewhat behind
            actualDelay = charDelay / 2
        }

        if (elapsed >= actualDelay) {
            // Add next character(s)
            const charsToAdd = Math.min(
                Math.ceil(elapsed / actualDelay),
                bufferedChars,
                5 // Max 5 chars at a time for smoothness
            )

            currentIndex += charsToAdd
            displayedText.value = targetText.value.slice(0, currentIndex)
            lastUpdateTime = now
        }

        animationFrame = requestAnimationFrame(updateDisplay)
    }

    function start() {
        if (animationFrame) return

        isTyping.value = true
        lastUpdateTime = performance.now()

        if (initialDelay > 0) {
            setTimeout(() => {
                animationFrame = requestAnimationFrame(updateDisplay)
            }, initialDelay)
        } else {
            animationFrame = requestAnimationFrame(updateDisplay)
        }
    }

    function stop() {
        if (animationFrame) {
            cancelAnimationFrame(animationFrame)
            animationFrame = null
        }
        isTyping.value = false
    }

    function reset() {
        stop()
        displayedText.value = ''
        targetText.value = ''
        currentIndex = 0
    }

    function append(text: string) {
        targetText.value += text
        if (!isTyping.value && displayedText.value.length < targetText.value.length) {
            start()
        }
    }

    function setContent(text: string) {
        targetText.value = text
        if (!isTyping.value && displayedText.value.length < targetText.value.length) {
            start()
        }
    }

    function finishImmediately() {
        stop()
        displayedText.value = targetText.value
        currentIndex = targetText.value.length
    }

    onUnmounted(() => {
        stop()
    })

    return {
        displayedText,
        targetText,
        isTyping,
        append,
        setContent,
        reset,
        finishImmediately,
        start,
        stop
    }
}
