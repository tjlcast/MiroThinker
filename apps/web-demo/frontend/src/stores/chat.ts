import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { useChatStorage } from '../composables/useChatStorage'
import { generateUUID } from '../utils/uuid'

export interface Message {
    id: string
    role: 'user' | 'assistant'
    content: string
    timestamp: Date
    thinking?: ThinkingProcess
    references?: Reference[]
    files?: UploadedFile[]
    isStreaming?: boolean
}

export interface ThinkingProcess {
    steps: ThinkingStep[]
    isExpanded: boolean
}

export interface ThinkingStep {
    id: string
    type: 'tool_call' | 'thinking' | 'summary'
    toolName?: string
    toolInput?: Record<string, unknown>
    toolResult?: string
    content?: string
    status: 'pending' | 'running' | 'done' | 'error'
    timestamp: Date
}

export interface Reference {
    id: number
    title: string
    source: string
    snippet: string
    url?: string
    date?: string
}

export interface UploadedFile {
    filename: string
    path: string
    size: number
    type: string
    url?: string
    previewUrl?: string
}

export const useChatStore = defineStore('chat', () => {
    // Storage
    const storage = useChatStorage()

    // State
    const conversationId = ref<string>(generateUUID())
    const messages = ref<Message[]>([])
    const currentTaskId = ref<string | null>(null)
    const isLoading = ref(false)
    const uploadedFiles = ref<UploadedFile[]>([])
    const globalReferences = ref<Record<number, Reference>>({})

    // Getters
    const hasMessages = computed(() => messages.value.length > 0)
    const lastMessage = computed(() => messages.value[messages.value.length - 1])
    const isStreaming = computed(() => lastMessage.value?.isStreaming ?? false)

    // Auto-save when messages change (debounced)
    let saveTimeout: ReturnType<typeof setTimeout> | null = null
    watch(
        () => messages.value.length,
        () => {
            if (saveTimeout) clearTimeout(saveTimeout)
            saveTimeout = setTimeout(() => {
                if (messages.value.length > 0 && !isStreaming.value) {
                    saveCurrentConversation()
                }
            }, 1000)
        }
    )

    // Also save when streaming ends
    watch(isStreaming, (streaming, wasStreaming) => {
        if (wasStreaming && !streaming && messages.value.length > 0) {
            saveCurrentConversation()
        }
    })

    // Actions
    async function saveCurrentConversation() {
        await storage.saveConversation(
            conversationId.value,
            JSON.parse(JSON.stringify(messages.value)),
            JSON.parse(JSON.stringify(globalReferences.value))
        )
    }

    async function loadConversation(id: string) {
        const conversation = await storage.loadConversation(id)
        if (conversation) {
            conversationId.value = conversation.id
            messages.value = conversation.messages.map((m: any) => ({
                ...m,
                timestamp: new Date(m.timestamp)
            })) as Message[]
            globalReferences.value = (conversation.references || {}) as Record<number, Reference>
            currentTaskId.value = null
            uploadedFiles.value = [] // clear uploads on load
        }
    }

    async function listConversations() {
        return await storage.listConversations()
    }

    async function deleteConversation(id: string) {
        await storage.deleteConversation(id)
        if (id === conversationId.value) {
            startNewConversation()
        }
    }

    async function clearAllHistory() {
        await storage.clearAllConversations()
        startNewConversation()
    }

    function startNewConversation() {
        conversationId.value = generateUUID()
        messages.value = []
        globalReferences.value = {}
        currentTaskId.value = null
        uploadedFiles.value = []
    }

    function removeMessage(id: string) {
        const index = messages.value.findIndex(m => m.id === id)
        if (index !== -1) {
            messages.value.splice(index, 1)
        }
    }

    function addUserMessage(content: string, files?: UploadedFile[]) {
        const message: Message = {
            id: generateUUID(),
            role: 'user',
            content,
            files: files || [],
            timestamp: new Date(),
        }
        messages.value.push(message)
        return message.id
    }

    function addAssistantMessage() {
        const message: Message = {
            id: generateUUID(),
            role: 'assistant',
            content: '',
            timestamp: new Date(),
            thinking: { steps: [], isExpanded: true },
            references: [],
            isStreaming: true,
        }
        messages.value.push(message)
        return message.id
    }

    function updateAssistantMessage(messageId: string, updates: Partial<Message>) {
        const index = messages.value.findIndex(m => m.id === messageId)
        if (index !== -1) {
            // Use Object.assign to avoid TS type issues with optional properties overriding required ones
            messages.value[index] = Object.assign({}, messages.value[index], updates)
        }
    }

    function appendContent(messageId: string, content: string) {
        const message = messages.value.find(m => m.id === messageId)
        if (message) {
            message.content += content
        }
    }

    function addThinkingStep(messageId: string, step: ThinkingStep) {
        const message = messages.value.find(m => m.id === messageId)
        if (message?.thinking) {
            message.thinking.steps.push(step)
        }
    }

    function updateThinkingStep(messageId: string, stepId: string, updates: Partial<ThinkingStep>) {
        const message = messages.value.find(m => m.id === messageId)
        if (message?.thinking) {
            const stepIndex = message.thinking.steps.findIndex(s => s.id === stepId)
            if (stepIndex !== -1) {
                message.thinking.steps[stepIndex] = Object.assign({}, message.thinking.steps[stepIndex], updates)
            }
        }
    }

    function toggleThinking(messageId: string) {
        const message = messages.value.find(m => m.id === messageId)
        if (message?.thinking) {
            message.thinking.isExpanded = !message.thinking.isExpanded
        }
    }

    function finishStreaming(messageId: string) {
        const message = messages.value.find(m => m.id === messageId)
        if (message) {
            message.isStreaming = false
            // Also mark all thinking steps as done
            if (message.thinking) {
                message.thinking.steps.forEach(step => {
                    if (step.status === 'running') {
                        step.status = 'done'
                    }
                })
            }
        }
    }

    function setReferences(refs: Record<number, Reference>) {
        globalReferences.value = refs
    }

    function addUploadedFile(file: UploadedFile) {
        uploadedFiles.value.push(file)
    }

    function removeUploadedFile(path: string) {
        const index = uploadedFiles.value.findIndex(f => f.path === path)
        if (index !== -1) {
            uploadedFiles.value.splice(index, 1)
        }
    }

    function clearUploadedFiles() {
        uploadedFiles.value = []
    }

    function clearChat() {
        startNewConversation()
    }

    function exportDebugData() {
        const data = {
            conversationId: conversationId.value,
            timestamp: new Date().toISOString(),
            messages: messages.value,
            globalReferences: globalReferences.value
        }

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `miroflow-debug-${conversationId.value.slice(0, 8)}-${new Date().toISOString().slice(0, 10)}.json`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
    }

    function setLoading(loading: boolean) {
        isLoading.value = loading
    }

    function setCurrentTaskId(taskId: string | null) {
        currentTaskId.value = taskId
    }

    // Placeholder for addReference, as it's in the return list but not defined in the snippet
    function addReference(reference: Reference) {
        globalReferences.value[reference.id] = reference
    }

    return {
        // State
        conversationId,
        messages,
        currentTaskId,
        isLoading,
        uploadedFiles,
        globalReferences,
        // Getters
        hasMessages,
        lastMessage,
        isStreaming,
        // Actions
        saveCurrentConversation,
        loadConversation,
        listConversations,
        deleteConversation,
        clearAllHistory,
        startNewConversation,
        removeMessage,
        addUserMessage,
        addAssistantMessage,
        updateAssistantMessage,
        appendContent,
        addThinkingStep,
        updateThinkingStep,
        toggleThinking,
        finishStreaming,
        setReferences,
        addUploadedFile,
        removeUploadedFile,
        clearUploadedFiles,
        clearChat,
        exportDebugData,
        setLoading,
        setCurrentTaskId,
        addReference,
    }
})
