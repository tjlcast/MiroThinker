import { ref, watch } from 'vue'

const DB_NAME = 'miroflow-chat'
const DB_VERSION = 1
const STORE_NAME = 'conversations'

interface StoredConversation {
    id: string
    title: string
    messages: unknown[]
    references: Record<number, unknown>
    createdAt: Date
    updatedAt: Date
}

let db: IDBDatabase | null = null

async function openDB(): Promise<IDBDatabase> {
    if (db) return db

    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION)

        request.onerror = () => reject(request.error)

        request.onsuccess = () => {
            db = request.result
            resolve(db)
        }

        request.onupgradeneeded = (event) => {
            const database = (event.target as IDBOpenDBRequest).result

            // Create conversations store
            if (!database.objectStoreNames.contains(STORE_NAME)) {
                const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' })
                store.createIndex('updatedAt', 'updatedAt', { unique: false })
            }
        }
    })
}

export function useChatStorage() {
    const isLoading = ref(false)
    const error = ref<string | null>(null)

    async function saveConversation(
        id: string,
        messages: unknown[],
        references: Record<number, unknown>
    ): Promise<void> {
        try {
            const database = await openDB()
            const transaction = database.transaction(STORE_NAME, 'readwrite')
            const store = transaction.objectStore(STORE_NAME)

            // Generate title from first user message
            const firstUserMsg = messages.find((m: any) => m.role === 'user')
            const title = firstUserMsg
                ? (firstUserMsg as any).content.slice(0, 50) + ((firstUserMsg as any).content.length > 50 ? '...' : '')
                : '新对话'

            const conversation: StoredConversation = {
                id,
                title,
                messages,
                references,
                createdAt: new Date(),
                updatedAt: new Date(),
            }

            // Check if exists, update if so
            const getRequest = store.get(id)
            getRequest.onsuccess = () => {
                if (getRequest.result) {
                    conversation.createdAt = getRequest.result.createdAt
                }
                store.put(conversation)
            }

            await new Promise<void>((resolve, reject) => {
                transaction.oncomplete = () => resolve()
                transaction.onerror = () => reject(transaction.error)
            })
        } catch (e) {
            error.value = String(e)
            console.error('Failed to save conversation:', e)
        }
    }

    async function loadConversation(id: string): Promise<StoredConversation | null> {
        try {
            isLoading.value = true
            const database = await openDB()
            const transaction = database.transaction(STORE_NAME, 'readonly')
            const store = transaction.objectStore(STORE_NAME)

            return new Promise((resolve, reject) => {
                const request = store.get(id)
                request.onsuccess = () => resolve(request.result || null)
                request.onerror = () => reject(request.error)
            })
        } catch (e) {
            error.value = String(e)
            console.error('Failed to load conversation:', e)
            return null
        } finally {
            isLoading.value = false
        }
    }

    async function listConversations(): Promise<StoredConversation[]> {
        try {
            isLoading.value = true
            const database = await openDB()
            const transaction = database.transaction(STORE_NAME, 'readonly')
            const store = transaction.objectStore(STORE_NAME)
            const index = store.index('updatedAt')

            return new Promise((resolve, reject) => {
                const request = index.openCursor(null, 'prev')
                const results: StoredConversation[] = []

                request.onsuccess = (event) => {
                    const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result
                    if (cursor) {
                        results.push(cursor.value)
                        cursor.continue()
                    } else {
                        resolve(results)
                    }
                }
                request.onerror = () => reject(request.error)
            })
        } catch (e) {
            error.value = String(e)
            console.error('Failed to list conversations:', e)
            return []
        } finally {
            isLoading.value = false
        }
    }

    async function deleteConversation(id: string): Promise<void> {
        try {
            const database = await openDB()
            const transaction = database.transaction(STORE_NAME, 'readwrite')
            const store = transaction.objectStore(STORE_NAME)

            store.delete(id)

            await new Promise<void>((resolve, reject) => {
                transaction.oncomplete = () => resolve()
                transaction.onerror = () => reject(transaction.error)
            })
        } catch (e) {
            error.value = String(e)
            console.error('Failed to delete conversation:', e)
        }
    }

    async function clearAllConversations(): Promise<void> {
        try {
            const database = await openDB()
            const transaction = database.transaction(STORE_NAME, 'readwrite')
            const store = transaction.objectStore(STORE_NAME)

            store.clear()

            await new Promise<void>((resolve, reject) => {
                transaction.oncomplete = () => resolve()
                transaction.onerror = () => reject(transaction.error)
            })
        } catch (e) {
            error.value = String(e)
            console.error('Failed to clear conversations:', e)
        }
    }

    return {
        isLoading,
        error,
        saveConversation,
        loadConversation,
        listConversations,
        deleteConversation,
        clearAllConversations,
    }
}
