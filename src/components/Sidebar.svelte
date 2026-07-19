<script>
  import { config, chats, activeChatId, systemPrompt, selectedModelIndex, sendingChats } from '../lib/stores.js'
  
  export let open = false
  
  function selectModel(event) {
    $selectedModelIndex = parseInt(event.target.value)
  }
  
  function selectPrompt(prompt) {
    $systemPrompt = prompt.systemPrompt
    $activeChatId = null
  }
  
  function selectChat(chatId) {
    $activeChatId = chatId
    const chat = $chats.find(c => c.id === chatId)
    if (chat) {
      $systemPrompt = chat.systemPrompt || ''
    }
  }
  
  function deleteChat(chatId, event) {
    event.stopPropagation()
    $chats = $chats.filter(c => c.id !== chatId)
    if ($activeChatId === chatId) {
      $activeChatId = null
    }
  }
</script>

<aside class="sidebar" class:open>
  {#if $config}
    <!-- Model Selection -->
    <div class="section">
      <label for="model-select">Model</label>
      <select id="model-select" on:change={selectModel}>
        {#each $config.models as model, i}
          <option value={i}>{model.name}</option>
        {/each}
      </select>
    </div>
    
    <!-- Prompt Buttons -->
    <div class="section">
      <div class="section-title">Prompts</div>
      {#each $config.prompts as prompt}
        <button class="prompt-btn" on:click={() => selectPrompt(prompt)}>
          {prompt.label}
        </button>
      {/each}
    </div>
    
    <!-- Chat List -->
    <div class="section chat-list">
      <div class="section-title">Ongoing Chats</div>
      {#each $chats as chat}
        <div 
          class="chat-item" 
          class:active={chat.id === $activeChatId}
          class:sending={$sendingChats.has(chat.id)}
          on:click={() => selectChat(chat.id)}
          on:keydown={(e) => e.key === 'Enter' && selectChat(chat.id)}
          role="button"
          tabindex="0"
        >
          {#if $sendingChats.has(chat.id)}
            <span class="loading-dot"></span>
          {/if}
          <span class="chat-title">{chat.title}</span>
          <button class="delete-btn" on:click={(e) => deleteChat(chat.id, e)}>×</button>
        </div>
      {/each}
    </div>
  {/if}
</aside>

<style>
  .sidebar {
    width: 260px;
    background-color: var(--color-surface);
    border-right: 1px solid var(--color-border);
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    font-size: 14px;
  }

  .section {
    padding: 12px;
    border-bottom: 1px solid var(--color-border);
  }

  .section-title {
    font-weight: 600;
    margin-bottom: 8px;
    color: var(--color-text-secondary);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  label {
    display: block;
    margin-bottom: 4px;
    color: var(--color-text-secondary);
    font-size: 13px;
  }

  select {
    width: 100%;
    padding: 8px 10px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    color: var(--color-text);
    font-size: 14px;
  }

  .prompt-btn {
    display: block;
    width: 100%;
    padding: 8px 12px;
    margin-bottom: 6px;
    border: 1px solid var(--color-primary);
    background-color: var(--color-bg);
    color: var(--color-primary);
    border-radius: var(--radius-sm);
    cursor: pointer;
    text-align: left;
    font-size: 13px;
    transition: all 0.15s ease;
  }

  .prompt-btn:hover {
    background-color: var(--color-primary);
    color: white;
  }

  .chat-list {
    flex: 1;
    overflow-y: auto;
  }

  .chat-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 12px;
    margin-bottom: 4px;
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .chat-item:hover {
    border-color: var(--color-primary);
    background-color: var(--color-surface);
  }

  .chat-item.active {
    border-color: var(--color-primary);
    background-color: var(--color-surface);
  }

  .chat-title {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .delete-btn {
    padding: 2px 6px;
    margin-left: 8px;
    border: none;
    background: none;
    color: var(--color-text-secondary);
    cursor: pointer;
    font-size: 16px;
    line-height: 1;
    opacity: 0;
    transition: opacity 0.15s ease;
  }

  .chat-item:hover .delete-btn {
    opacity: 1;
  }

  .delete-btn:hover {
    color: var(--color-danger);
  }

  .chat-item.sending {
    border-left: 3px solid var(--color-primary);
  }

  .chat-item.sending .chat-title {
    color: var(--color-text-secondary);
  }

  .loading-dot {
    width: 6px;
    height: 6px;
    background-color: var(--color-primary);
    border-radius: 50%;
    margin-right: 8px;
    flex-shrink: 0;
    animation: pulse 1.5s ease-in-out infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.3; }
  }

  @media (max-width: 768px) {
    .sidebar {
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      z-index: 100;
      transform: translateX(-100%);
      transition: transform 0.25s ease;
      box-shadow: none;
    }
    
    .sidebar.open {
      transform: translateX(0);
      box-shadow: 4px 0 20px rgba(0, 0, 0, 0.15);
    }
  }
</style>