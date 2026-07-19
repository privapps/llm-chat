<script>
  import { onDestroy, tick } from 'svelte'
  import { config, chats, activeChatId, activeChat, systemPrompt, selectedModel, sendingChats, sendingStartedAt } from '../lib/stores.js'
  import { callLLM } from '../lib/api.js'
  import { getElapsedSeconds } from '../lib/elapsed.js'
  import Message from './Message.svelte'
  
  let userInput = ''
  let scrollContainer
  
  const MAX_INPUT_LENGTH = 10000
  const MAX_SYSTEM_PROMPT_LENGTH = 5000
  
  $: isViewingChat = $activeChat !== null
  $: isSending = $sendingChats.has($activeChatId)
  $: inputTooLong = userInput.length > MAX_INPUT_LENGTH
  $: waitingSince = $activeChatId ? $sendingStartedAt.get($activeChatId) : null
  $: waitingSeconds = isSending ? getElapsedSeconds(waitingSince, currentTime) : 0

  let currentTime = Date.now()
  const timerId = setInterval(() => {
    currentTime = Date.now()
  }, 1000)

  onDestroy(() => clearInterval(timerId))
  
  async function handleSend() {
    const trimmedInput = userInput.trim()
    if (!trimmedInput || $sendingChats.has($activeChatId)) return
    
    if (trimmedInput.length > MAX_INPUT_LENGTH) {
      alert(`Message too long (${trimmedInput.length} chars). Maximum is ${MAX_INPUT_LENGTH} characters.`)
      return
    }
    
    if (!$selectedModel?.api_key) {
      alert('Please configure an API key for the selected model')
      return
    }
    
    if (!$selectedModel) {
      alert('Please select a model')
      return
    }
    
    // Capture state at call time — never re-read stores after async boundary
    let targetId = $activeChatId
    const promptForApi = $systemPrompt
    const modelForApi = $selectedModel
    
    // Create new chat if needed
    if (!targetId) {
      const newChat = {
        id: crypto.randomUUID(),
        title: trimmedInput.substring(0, 60) + (trimmedInput.length > 60 ? '...' : ''),
        systemPrompt: promptForApi,
        messages: []
      }
      $chats = [...$chats, newChat]
      targetId = newChat.id
      $activeChatId = targetId
    }
    
    // Add user message
    const userMessage = { role: 'user', content: trimmedInput }
    $chats = $chats.map(chat => {
      if (chat.id === targetId) {
        return {
          ...chat,
          messages: [...chat.messages, userMessage],
          title: chat.messages.length === 0 ? trimmedInput.substring(0, 60) + (trimmedInput.length > 60 ? '...' : '') : chat.title
        }
      }
      return chat
    })
    
    userInput = ''
    $sendingChats = new Set([...$sendingChats, targetId])
    $sendingStartedAt = new Map([...$sendingStartedAt, [targetId, Date.now()]])
    
    try {
      // Get messages for this specific chat - only send role and content
      const chat = $chats.find(c => c.id === targetId)
      const messages = (chat?.messages || [])
        .filter(msg => !msg.isAsyncStatus)
        .map(msg => ({
          role: msg.role,
          content: msg.content
        }))

      const result = await callLLM(modelForApi, promptForApi, messages, {
        onAsyncAccepted: ({ url }) => {
          const statusMessage = {
            role: 'assistant',
            isAsyncStatus: true,
            asyncUrl: url,
            content: 'Async request accepted.'
          }
          $chats = $chats.map(chat => {
            if (chat.id === targetId) {
              return {
                ...chat,
                messages: [...chat.messages, statusMessage]
              }
            }
            return chat
          })
        }
      })

      // Add assistant message — use captured targetId
      const assistantMessage = {
        role: 'assistant',
        content: result.content,
        model: result.model,
        reasoning: result.reasoning,
        duration: result.duration
      }
      $chats = $chats.map(chat => {
        if (chat.id === targetId) {
          return {
            ...chat,
            messages: [...chat.messages, assistantMessage]
          }
        }
        return chat
      })
    } catch (error) {
      // Add error message — use captured targetId
      const errorMessage = { 
        role: 'assistant', 
        content: `Error: ${error.message}`,
        isError: true
      }
      $chats = $chats.map(chat => {
        if (chat.id === targetId) {
          return {
            ...chat,
            messages: [...chat.messages, errorMessage]
          }
        }
        return chat
      })
    } finally {
      $sendingChats = new Set([...$sendingChats].filter(id => id !== targetId))
      const nextSendingStartedAt = new Map($sendingStartedAt)
      nextSendingStartedAt.delete(targetId)
      $sendingStartedAt = nextSendingStartedAt
      await tick()
      if (targetId === $activeChatId) {
        scrollToBottom()
      }
    }
  }
  
  function scrollToBottom() {
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollContainer.scrollHeight
    }
  }
  
  function handleKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSend()
    }
  }
</script>

<div class="chat-area">
  <!-- Messages container with system prompt inside -->
  <div class="messages-container" bind:this={scrollContainer}>
    <!-- System Prompt - read-only when viewing existing chat -->
    <div class="system-prompt-section">
      <label for="system-prompt">System Prompt</label>
      <textarea 
        id="system-prompt"
        bind:value={$systemPrompt}
        rows="3"
        placeholder="Enter system prompt..."
        readonly={isViewingChat}
      ></textarea>
    </div>
    
    <!-- Messages - when chat exists -->
    {#if $activeChat}
      {#each $activeChat.messages as msg}
        <Message {msg} />
      {/each}
    {/if}

    {#if isSending}
      <div class="waiting-indicator" role="status" aria-live="polite">
        <span>Waiting for response...</span>
        <span class="waiting-time">{waitingSeconds}s</span>
      </div>
    {/if}
  </div>
  
  <!-- User Input - always visible, at bottom -->
  <div class="input-section">
    <textarea
      bind:value={userInput}
      rows="5"
      placeholder="Type your message..."
      on:keydown={handleKeydown}
      maxlength={MAX_INPUT_LENGTH}
    ></textarea>
    {#if inputTooLong}
      <div class="input-warning">
        {userInput.length}/{MAX_INPUT_LENGTH} characters
      </div>
    {/if}
    <button
      class="send-btn"
      on:click={handleSend}
      disabled={isSending || !userInput.trim() || inputTooLong}
    >
      {isSending ? 'Sending...' : 'Send'}
    </button>
  </div>
</div>

<style>
  .chat-area {
    flex: 1;
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
  }

  .system-prompt-section {
    padding: 12px 16px;
    border-bottom: 1px solid var(--color-border);
    background-color: var(--color-surface);
  }

  label {
    display: block;
    margin-bottom: 4px;
    color: var(--color-text-secondary);
    font-size: 13px;
    font-weight: 500;
  }

  textarea {
    width: 100%;
    padding: 10px 12px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    color: var(--color-text);
    font-family: var(--font-sans);
    font-size: 14px;
    resize: vertical;
    transition: border-color 0.15s ease;
  }

  textarea:focus {
    outline: none;
    border-color: var(--color-primary);
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
  }

  textarea:disabled,
  textarea[readonly] {
    background-color: var(--color-surface);
    cursor: not-allowed;
    opacity: 0.7;
  }

  .input-section {
    flex: 0 0 auto;
    padding: 16px;
    border-top: 1px solid var(--color-border);
    background-color: var(--color-bg);
  }

  .send-btn {
    margin-top: 10px;
    padding: 10px 24px;
    background-color: var(--color-primary);
    color: white;
    border: none;
    border-radius: var(--radius-sm);
    cursor: pointer;
    font-weight: 500;
    transition: background-color 0.15s ease;
  }

  .send-btn:hover:not(:disabled) {
    background-color: var(--color-primary-hover);
  }

  .send-btn:disabled {
    background-color: var(--color-border);
    cursor: not-allowed;
  }

  .input-warning {
    margin-top: 6px;
    font-size: 12px;
    color: var(--color-danger);
  }

  .messages-container {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 20px;
  }

  .waiting-indicator {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    padding: 8px 12px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    color: var(--color-text-secondary);
    font-size: 13px;
  }

  .waiting-indicator::before {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: var(--color-primary);
    content: '';
    animation: waiting-pulse 1.2s ease-in-out infinite;
  }

  .waiting-time {
    min-width: 28px;
    color: var(--color-text);
    font-variant-numeric: tabular-nums;
  }

  @keyframes waiting-pulse {
    0%, 100% {
      opacity: 0.35;
    }
    50% {
      opacity: 1;
    }
  }

  @media (max-width: 768px) {
    .messages-container {
      padding: 12px;
    }

    .input-section {
      padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
    }

    .input-section textarea {
      height: clamp(56px, 12dvh, 72px);
      min-height: 56px;
      max-height: 20dvh;
      resize: vertical;
      font-size: 16px;
    }

    .send-btn {
      width: 100%;
      min-height: 44px;
      margin-top: 8px;
    }
  }
</style>