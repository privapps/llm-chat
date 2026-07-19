<script>
  import { renderMarkdown } from '../lib/markdown.js'
  
  export let msg

  const ASYNC_READER_PREFIX = 'https://privapps.github.io/md-reader/#llm-completions='
  
  $: reasoningLabel = typeof msg.reasoning === 'string' ? msg.reasoning : msg.reasoning?.effort || null
  
  let copied = false
  
  async function copyContent() {
    await navigator.clipboard.writeText(msg.content)
    copied = true
    setTimeout(() => { copied = false }, 1500)
  }
</script>

<div class="message" class:user={msg.role === 'user'} class:assistant={msg.role === 'assistant'} class:error={msg.isError}>
  {#if msg.role === 'user'}
    <div class="content">{msg.content}</div>
  {:else if msg.isAsyncStatus}
    <div class="async-status" role="status">
      <span>{msg.content}</span>
      <a href={`${ASYNC_READER_PREFIX}${msg.asyncUrl}`} target="_blank" rel="noopener noreferrer">
        Open result URL
      </a>
    </div>
  {:else}
    {#if reasoningLabel}
      <details class="reasoning-block">
        <summary class="reasoning-toggle">Thinking</summary>
        <div class="reasoning-content">{reasoningLabel}</div>
      </details>
    {/if}
    <div class="content">{@html renderMarkdown(msg.content)}</div>
    {#if msg.model}
      <div class="metadata">
        {msg.model} | {msg.duration}s
        <button class="copy-btn" on:click={copyContent}>{copied ? 'Copied!' : 'Copy'}</button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .message {
    margin-bottom: 16px;
    max-width: 85%;
  }

  .user {
    margin-left: auto;
    text-align: right;
  }

  .user .content {
    background-color: var(--color-primary);
    color: white;
    padding: 12px 16px;
    border-radius: var(--radius-lg) var(--radius-lg) 4px var(--radius-lg);
    display: inline-block;
    text-align: left;
  }

  .assistant {
    margin-right: auto;
  }

  .assistant .content {
    background-color: var(--color-surface);
    color: var(--color-text);
    padding: 12px 16px;
    border-radius: var(--radius-lg) var(--radius-lg) var(--radius-lg) 4px;
    overflow-wrap: break-word;
    word-break: break-word;
  }

  .error .content {
    background-color: var(--color-danger);
    color: white;
    border: 1px solid var(--color-danger);
  }

  .async-status {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
    border: 1px solid var(--color-border);
    border-left: 3px solid var(--color-primary);
    border-radius: var(--radius-md);
    background-color: var(--color-surface);
    color: var(--color-text-secondary);
    font-size: 13px;
  }

  .async-status a {
    color: var(--color-primary);
    text-decoration: none;
    overflow-wrap: anywhere;
    white-space: nowrap;
  }

  .async-status a:hover {
    text-decoration: underline;
  }

  .metadata {
    margin-top: 8px;
    font-size: 12px;
    color: var(--color-text-secondary);
  }

  .content :global(code) {
    background-color: var(--color-surface);
    padding: 2px 6px;
    border-radius: var(--radius-sm);
    font-family: var(--font-mono);
    font-size: 0.85em;
  }

  .content :global(pre) {
    background-color: var(--color-code-bg);
    color: var(--color-code-text);
    padding: 16px;
    border-radius: var(--radius-md);
    overflow-x: auto;
    max-width: 100%;
    margin: 12px 0;
    line-height: 1.5;
  }

  .content :global(pre code) {
    background: none;
    padding: 0;
    color: inherit;
    font-size: 13px;
  }

  .content :global(a) {
    color: var(--color-primary);
    text-decoration: none;
  }

  .content :global(a:hover) {
    text-decoration: underline;
  }

  .content :global(blockquote) {
    border-left: 3px solid var(--color-primary);
    padding-left: 12px;
    margin: 12px 0;
    color: var(--color-text-secondary);
  }

  .content :global(hr) {
    border: none;
    border-top: 1px solid var(--color-border);
    margin: 16px 0;
  }

  .content :global(ul), .content :global(ol) {
    padding-left: 24px;
    margin: 8px 0;
  }

  .content :global(li) {
    margin: 4px 0;
  }

  .content :global(h1), .content :global(h2), .content :global(h3) {
    margin: 16px 0 8px;
    font-weight: 600;
  }

  .content :global(h1) { font-size: 1.5em; }
  .content :global(h2) { font-size: 1.3em; }
  .content :global(h3) { font-size: 1.1em; }

  .content :global(table) {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0;
    font-size: 14px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    overflow: hidden;
  }

  .content :global(thead) {
    background-color: var(--color-surface);
  }

  .content :global(th) {
    text-align: left;
    padding: 10px 14px;
    font-weight: 600;
    color: var(--color-text-secondary);
    border-bottom: 2px solid var(--color-border);
  }

  .content :global(td) {
    padding: 10px 14px;
    border-bottom: 1px solid var(--color-border);
  }

  .content :global(tr:nth-child(even)) {
    background-color: var(--color-surface);
  }

  .content :global(tr:last-child td) {
    border-bottom: none;
  }

  .content :global(tr:hover) {
    background-color: var(--color-surface);
  }

  .copy-btn {
    margin-left: 8px;
    padding: 2px 8px;
    font-size: 11px;
    color: var(--color-text-secondary);
    background: transparent;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .copy-btn:hover {
    color: var(--color-primary);
    border-color: var(--color-primary);
  }

  .reasoning-block {
    margin-top: 8px;
    font-size: 13px;
  }

  .reasoning-toggle {
    cursor: pointer;
    color: var(--color-text-secondary);
    font-style: italic;
    user-select: none;
  }

  .reasoning-toggle:hover {
    color: var(--color-primary);
  }

  .reasoning-content {
    margin-top: 6px;
    padding: 10px 12px;
    background-color: var(--color-surface);
    border-left: 3px solid var(--color-text-secondary);
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
    color: var(--color-text-secondary);
    font-size: 13px;
    line-height: 1.5;
    white-space: pre-wrap;
  }

  @media (max-width: 768px) {
    .message {
      max-width: 95%;
    }
    
    .user .content,
    .assistant .content {
      padding: 10px 14px;
    }
    
    .content :global(table) {
      font-size: 13px;
    }
    
    .content :global(th),
    .content :global(td) {
      padding: 8px 10px;
    }
  }
</style>
