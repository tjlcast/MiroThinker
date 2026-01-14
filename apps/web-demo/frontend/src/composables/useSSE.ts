import { ref } from 'vue'
import { useChatStore, type ThinkingStep } from '../stores/chat'

export function useSSE() {
    const chatStore = useChatStore()
    const eventSource = ref<EventSource | null>(null)

    async function startQuery(query: string, filePath?: string) {
        // Build URL matching the backend: /api/stream?query=...
        const params = new URLSearchParams({ query })

        // Track answer length for each step to avoid duplication when appending deltas
        const stepAnswerLengths = new Map<string, number>()
        // Note: backend doesn't explicitly handle file_path in /api/stream arguments, 
        // but looking at source it might be passed via other means or just ignored for now.
        // We'll keep it in params just in case.
        if (filePath) {
            params.append('file_path', filePath)
        }

        // Use /api/stream instead of /api/query
        const url = `/api/stream?${params.toString()}`

        // Create assistant message
        const messageId = chatStore.addAssistantMessage()
        chatStore.setLoading(true)

        return new Promise<void>((resolve, reject) => {
            eventSource.value = new EventSource(url)

            eventSource.value.onopen = () => {
                console.log('[SSE] Connection opened')
            }

            eventSource.value.onerror = (error) => {
                console.error('[SSE] Error:', error)
                chatStore.finishStreaming(messageId)
                chatStore.setLoading(false)
                eventSource.value?.close()
                reject(error)
            }

            // === Standard Events from StreamHandler ===

            // 1. Message (Content Streaming)
            eventSource.value.addEventListener('message', (e) => {
                try {
                    const data = JSON.parse(e.data)
                    // Backend format: { message_id: "...", delta: { content: "..." } }
                    if (data.delta && data.delta.content) {
                        chatStore.appendContent(messageId, data.delta.content)
                    }
                } catch (err) {
                    console.error('Error parsing message event:', err)
                }
            })

            // 2. Tool Call (Start/Input)
            eventSource.value.addEventListener('tool_call', (e) => {
                try {
                    const data = JSON.parse(e.data)
                    // Backend format: { tool_call_id, tool_name, tool_input: {...}, delta_input: {...} }

                    const stepId = data.tool_call_id || `tool-${Date.now()}`
                    const toolName = data.tool_name

                    // Check if this step already exists
                    const message = chatStore.messages.find(m => m.id === messageId)
                    const existingStep = message?.thinking?.steps.find(s => s.id === stepId)

                    if (existingStep) {
                        // Handle input delta
                        if (data.delta_input) {
                            const currentInput = existingStep.toolInput || {}

                            // Merge strategy for show_text: concat string
                            if (toolName === 'show_text' && typeof data.delta_input.text === 'string') {
                                existingStep.toolInput = {
                                    ...currentInput,
                                    text: (currentInput.text || '') + data.delta_input.text
                                }
                            } else {
                                // Simple merge for other simple fields (naïve)
                                existingStep.toolInput = { ...currentInput, ...data.delta_input }
                            }
                        }

                        // Special handling for show_text splitting:
                        if (toolName === 'show_text' && existingStep.toolInput?.text) {
                            const fullText = existingStep.toolInput.text as string
                            const thinkEndIndex = fullText.indexOf('</think>')

                            // Track answer length for this step to calculate delta/append correctly
                            // unique key for this step in this session
                            const stepKey = stepId
                            const currentLen = stepAnswerLengths.get(stepKey) || 0

                            if (thinkEndIndex !== -1) {
                                // Found closing tag
                                const splitIndex = thinkEndIndex + 8 // length of </think>
                                if (splitIndex < fullText.length) {
                                    const answerPart = fullText.slice(splitIndex)
                                    const thoughtPart = fullText.slice(0, splitIndex)

                                    // Update step to only have thought
                                    existingStep.toolInput.text = thoughtPart

                                    // Append ONLY the new part of the answer
                                    if (answerPart.length > currentLen) {
                                        const delta = answerPart.slice(currentLen)
                                        chatStore.appendContent(messageId, delta)
                                        stepAnswerLengths.set(stepKey, answerPart.length)
                                    }
                                }
                            } else if (!fullText.includes('<think>') && !fullText.trim().startsWith('<')) {
                                // No think tags at all? Assume it is pure answer.
                                // But be careful of partial streaming "<"
                                if (fullText.length > 10 || !fullText.startsWith('<')) {
                                    // Move all to message. 
                                    // Note: fullText grows. We must append DELTA.
                                    if (fullText.length > currentLen) {
                                        const delta = fullText.slice(currentLen)
                                        chatStore.appendContent(messageId, delta)
                                        stepAnswerLengths.set(stepKey, fullText.length)
                                    }

                                    // Clear input from step as it is moved to main content
                                    existingStep.toolInput.text = ''
                                    existingStep.status = 'done'
                                }
                            }
                        }


                        // Update existing step with result if it comes later
                        if (data.tool_input && data.tool_input.result) {
                            chatStore.updateThinkingStep(messageId, stepId, {
                                toolResult: data.tool_input.result,
                                status: 'done'
                            })
                        }
                    } else {
                        // Create new step
                        const step: ThinkingStep = {
                            id: stepId,
                            type: 'tool_call',
                            toolName: toolName,
                            toolInput: data.tool_input || data.delta_input || {},
                            status: (data.tool_input && data.tool_input.result) ? 'done' : 'running',
                            toolResult: (data.tool_input && data.tool_input.result) ? data.tool_input.result : undefined,
                            timestamp: new Date(),
                        }

                        // Initial check for non-thinking show_text
                        if (toolName === 'show_text' && step.toolInput?.text) {
                            const txt = step.toolInput.text as string
                            if (!txt.includes('<think>') && txt.trim() && (txt.length > 10 || !txt.startsWith('<'))) {
                                chatStore.appendContent(messageId, txt)
                                step.toolInput.text = ''
                                step.status = 'done'
                            }
                        }

                        chatStore.addThinkingStep(messageId, step)
                    }

                    // Special handling for show_text splitting:
                    // If we have content in show_text, check for <think> tags.
                    // If content is outside <think>, push to message content.

                    // Current approach: Just strip <think> for now for the step display (in component).
                    // BUT for the "Answer", we need to append to message.

                    // Robust streaming split is hard without state.
                    // Hack: If the text does NOT start with <think> (ignoring whitespace), it's likely an answer?
                    // User says result IS in thinking chain. So backend uses show_text for answer.

                    // Strategy: parsing only on updates is tricky. 
                    // Let's assume for now we handle this by just fixing the COMPONENT display 
                    // and leave the content in thinking for safety, 
                    // UNLESS we are sure.

                    // Wait, user wants it out of thinking.
                } catch (err) {
                    console.error('Error parsing tool_call event:', err)
                }
            })

            // 3. Workflow/Agent Events
            eventSource.value.addEventListener('start_of_agent', (e) => {
                const event = e as MessageEvent
                console.log('Agent Start:', event.data)
            })

            // === Custom Events ===

            // Task ID
            eventSource.value.addEventListener('task_id', (e) => {
                const event = e as MessageEvent
                const data = JSON.parse(event.data)
                chatStore.setCurrentTaskId(data.task_id)
            })

            // Tool Result
            eventSource.value.addEventListener('tool_result', (e) => {
                const event = e as MessageEvent
                const data = JSON.parse(event.data)
                // Need to match by tool_name or ID
                const message = chatStore.messages.find(m => m.id === messageId)
                if (message?.thinking) {
                    // Try to find running step with same tool name
                    const step = message.thinking.steps.find(
                        s => s.toolName === data.tool_name && s.status === 'running'
                    )
                    if (step) {
                        chatStore.updateThinkingStep(messageId, step.id, {
                            toolResult: data.result,
                            status: 'done',
                        })
                    }
                }
            })

            // Done
            eventSource.value.addEventListener('done', () => {
                console.log('[SSE] Stream completed')
                chatStore.finishStreaming(messageId)
                chatStore.setLoading(false)
                eventSource.value?.close()
                resolve()
            })

            // Error message
            eventSource.value.addEventListener('error', (e) => {
                const event = e as MessageEvent
                try {
                    const data = JSON.parse(event.data)
                    console.error('[SSE] Server error event:', data)
                    const errorMsg = data.error || data.message || 'Unknown error'
                    chatStore.appendContent(messageId, `\n\n❌ Error: ${errorMsg}`)
                } catch (err) {
                    console.error('Error parsing error event:', err)
                }
            })
        })
    }

    function stopQuery() {
        if (eventSource.value) {
            eventSource.value.close()
            eventSource.value = null
        }

        if (chatStore.currentTaskId) {
            // Updated to match backend: POST /api/stop?task_id=...
            fetch(`/api/stop?task_id=${chatStore.currentTaskId}`, { method: 'POST' })
                .catch(console.error)
        }

        chatStore.setLoading(false)
    }

    return {
        startQuery,
        stopQuery,
    }
}
