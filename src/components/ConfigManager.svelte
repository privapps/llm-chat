<script>
  import { config } from '../lib/stores.js'
  import { saveConfig, getDefaultConfig } from '../lib/config.js'
  
  let showModal = false
  let configText = ''
  let toasts = []
  
  const MAX_CONFIG_SIZE = 50000 // 50KB limit
  
  function addToast(message, type = 'success') {
    const id = Date.now()
    toasts = [...toasts, { id, message, type }]
    setTimeout(() => {
      toasts = toasts.filter(t => t.id !== id)
    }, 3000)
  }
  
  function openEditor() {
    configText = JSON.stringify($config, null, 2)
    showModal = true
  }
  
  function closeModal() {
    showModal = false
    configText = ''
  }
  
  function save() {
    // Check payload size
    if (configText.length > MAX_CONFIG_SIZE) {
      addToast(`Config too large (${configText.length} bytes). Maximum is ${MAX_CONFIG_SIZE} bytes.`, 'error')
      return
    }
    
    try {
      const parsed = JSON.parse(configText)
      if (saveConfig(parsed)) {
        addToast('Config saved successfully', 'success')
        closeModal()
      } else {
        addToast('Invalid config format', 'error')
      }
    } catch (err) {
      addToast('Invalid JSON: ' + err.message, 'error')
    }
  }
  
  function resetConfig() {
    const defaults = getDefaultConfig()
    if (saveConfig(defaults)) {
      configText = JSON.stringify(defaults, null, 2)
      addToast('Config reset to defaults', 'success')
    }
  }
  
  function handleKeydown(event) {
    if (event.key === 'Escape') {
      closeModal()
    }
  }
</script>

<div class="config-manager">
  <button on:click={openEditor}>Edit Config</button>
</div>

{#if showModal}
  <!-- svelte-ignore a11y-click-events-have-key-events -->
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="modal-overlay" on:click|self={closeModal} on:keydown={handleKeydown}>
    <div class="modal">
      <div class="modal-header">
        <span>Edit Config</span>
        <button class="close-btn" on:click={closeModal}>×</button>
      </div>
      <textarea
        class="config-editor"
        bind:value={configText}
        spellcheck="false"
      ></textarea>
      <div class="modal-footer">
        <button class="reset-btn" on:click={resetConfig}>Reset to Default</button>
        <div class="footer-right">
          <button class="cancel-btn" on:click={closeModal}>Cancel</button>
          <button class="save-btn" on:click={save}>Save</button>
        </div>
      </div>
    </div>
  </div>
{/if}

{#if toasts.length > 0}
  <div class="toasts">
    {#each toasts as toast}
      <div class="toast" class:success={toast.type === 'success'} class:error={toast.type === 'error'}>
        {toast.message}
      </div>
    {/each}
  </div>
{/if}

<style>
  .config-manager {
    display: flex;
    gap: 8px;
    padding: 10px 16px;
    border-bottom: 1px solid var(--color-border);
    background-color: var(--color-surface);
  }

  .config-manager button {
    padding: 6px 14px;
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    color: var(--color-text);
    border-radius: var(--radius-sm);
    cursor: pointer;
    font-size: 13px;
    transition: all 0.15s ease;
  }

  .config-manager button:hover {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }

  .modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .modal {
    background: var(--color-bg);
    border-radius: var(--radius-md);
    width: 90vw;
    height: 85vh;
    display: flex;
    flex-direction: column;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  }

  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 18px;
    border-bottom: 1px solid var(--color-border);
    font-weight: 600;
  }

  .close-btn {
    background: none;
    border: none;
    font-size: 22px;
    cursor: pointer;
    color: var(--color-text-secondary);
    padding: 0 4px;
    line-height: 1;
  }

  .close-btn:hover {
    color: var(--color-text);
  }

  .config-editor {
    flex: 1;
    min-height: 400px;
    padding: 14px;
    border: none;
    background-color: var(--color-bg);
    color: var(--color-text);
    font-family: var(--font-mono);
    font-size: 14px;
    line-height: 1.6;
    resize: none;
    outline: none;
  }

  .modal-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding: 12px 18px;
    border-top: 1px solid var(--color-border);
  }

  .footer-right {
    display: flex;
    gap: 8px;
  }

  .reset-btn {
    padding: 8px 16px;
    border: 1px solid var(--color-danger);
    background: var(--color-bg);
    color: var(--color-danger);
    border-radius: var(--radius-sm);
    cursor: pointer;
    font-size: 13px;
  }

  .reset-btn:hover {
    background: var(--color-danger);
    color: white;
  }

  .cancel-btn {
    padding: 8px 16px;
    border: 1px solid var(--color-border);
    background: var(--color-bg);
    color: var(--color-text);
    border-radius: var(--radius-sm);
    cursor: pointer;
    font-size: 13px;
  }

  .cancel-btn:hover {
    background-color: var(--color-surface);
  }

  .save-btn {
    padding: 8px 16px;
    border: 1px solid var(--color-primary);
    background: var(--color-primary);
    color: white;
    border-radius: var(--radius-sm);
    cursor: pointer;
    font-size: 13px;
    font-weight: 500;
  }

  .save-btn:hover {
    background: var(--color-primary-hover);
  }

  .toasts {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 2000;
  }

  .toast {
    padding: 12px 18px;
    margin-bottom: 8px;
    border-radius: var(--radius-sm);
    color: white;
    font-size: 14px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }

  .toast.success {
    background-color: var(--color-success);
  }

  .toast.error {
    background-color: var(--color-danger);
  }
</style>
