<script>
  import { onMount } from 'svelte'
  import { loadConfig, loadTheme, toggleTheme } from './lib/config.js'
  import { config, theme } from './lib/stores.js'
  import Sidebar from './components/Sidebar.svelte'
  import ChatArea from './components/ChatArea.svelte'
  import ConfigManager from './components/ConfigManager.svelte'
  
  let sidebarOpen = false
  $: isDark = $theme === 'dark'
  
  onMount(() => {
    loadConfig()
    loadTheme()
    document.addEventListener('keydown', handleKeydown)
    return () => document.removeEventListener('keydown', handleKeydown)
  })

  function handleKeydown(event) {
    if (event.key === 'Escape' && sidebarOpen) {
      closeSidebar()
    }
  }
  
  function toggleSidebar() {
    sidebarOpen = !sidebarOpen
  }
  
  function closeSidebar() {
    sidebarOpen = false
  }
</script>

<div class="app">
  {#if sidebarOpen}
    <!-- svelte-ignore a11y-click-events-have-key-events -->
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div class="sidebar-overlay" on:click={closeSidebar}></div>
  {/if}
  <Sidebar bind:open={sidebarOpen} />
  <div class="main-area-wrapper">
    <div class="mobile-header">
      <button
        class="hamburger"
        on:click={toggleSidebar}
        aria-label={sidebarOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={sidebarOpen}
      >
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
      </button>
      <span class="app-title">Chat</span>
    </div>
    <main class="main-area" aria-hidden={sidebarOpen}>
      <ConfigManager />
      <ChatArea />
      <button class="theme-toggle" on:click={toggleTheme} aria-label="Toggle theme">
        {isDark ? '☀️' : '🌙'}
      </button>
    </main>
  </div>
</div>

<style>
  .app {
    display: flex;
    height: 100%;
    position: relative;
  }
  
  .main-area-wrapper {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-width: 0;
  }

  .main-area {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
  }

  .theme-toggle {
    position: absolute;
    top: 12px;
    right: 16px;
    z-index: 10;
    padding: 8px 12px;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-bg);
    cursor: pointer;
    font-size: 16px;
    transition: all 0.15s ease;
  }

  .theme-toggle:hover {
    border-color: var(--color-primary);
  }
  
  .mobile-header {
    display: none;
    align-items: center;
    padding: 10px 16px;
    border-bottom: 1px solid var(--color-border);
    background-color: var(--color-bg);
  }
  
  .hamburger {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  
  .hamburger span {
    display: block;
    width: 20px;
    height: 2px;
    background-color: var(--color-text);
    border-radius: 1px;
  }
  
  .app-title {
    margin-left: 12px;
    font-weight: 600;
    color: var(--color-text);
  }
  
  .sidebar-overlay {
    display: none;
  }
  
  @media (max-width: 768px) {
    .mobile-header {
      display: flex;
    }
    
    .sidebar-overlay {
      display: block;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: rgba(0, 0, 0, 0.4);
      z-index: 90;
    }
  }
</style>
