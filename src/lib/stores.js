import { writable, derived } from 'svelte/store'

// Theme store - 'light' or 'dark'
export const theme = writable('light')

// Config store - holds the parsed configuration
export const config = writable(null)

// Selected model index (from sidebar dropdown)
export const selectedModelIndex = writable(0)

// Derived store for the selected model object
export const selectedModel = derived(
  [config, selectedModelIndex],
  ([$config, $selectedModelIndex]) => {
    if (!$config?.models?.[$selectedModelIndex]) return null
    return $config.models[$selectedModelIndex]
  }
)

// Chat sessions - in-memory only, no persistence
export const chats = writable([])

// Set of chat IDs currently waiting for LLM response
export const sendingChats = writable(new Set())

// Request start timestamps keyed by chat ID, used by the response timer
export const sendingStartedAt = writable(new Map())

// Active chat ID
export const activeChatId = writable(null)

// Derived store for the active chat object
export const activeChat = derived(
  [chats, activeChatId],
  ([$chats, $activeChatId]) => {
    if (!$activeChatId) return null
    return $chats.find(chat => chat.id === $activeChatId) || null
  }
)

// System prompt - bound to the textarea
export const systemPrompt = writable('You are a helpful assistant.')