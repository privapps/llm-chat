import { config, theme } from './stores'

const STORAGE_KEY = 'appConfig'

// Default sample config - clearly marked placeholder keys
const defaultConfig = {
  models: [
    {
      name: "gpt-5-mini",
      endpoint: "https://api.openai.com/v1/chat/completions",
      api_key: "YOUR_API_KEY_HERE",
      model: "gpt-5-mini",
      reasoning: { effort: "medium" }
    }
  ],
  prompts: [
    { label: "Friendly Assistant", systemPrompt: "You are a friendly and helpful assistant." },
    {
      label: "LLM writer",
      systemPrompt: "Act as an expert Prompt Engineer. Transform the user's input into a concise, high-impact prompt by defining a specific AI persona, clear task steps, necessary context, and strict output constraints. Output ONLY the optimized prompt with no extra commentary."
    }
  ]
}

// Validate endpoint: must be HTTPS URL or relative path (same-origin).
// HTTP is allowed only for localhost during local development.
function isValidEndpoint(str) {
  if (!str || typeof str !== 'string') return false
  if (str.startsWith('/')) return true

  try {
    const url = new URL(str)
    if (url.hostname.length === 0) return false
    if (url.protocol === 'https:') return true
    return url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
  } catch {
    return false
  }
}

// Validate config structure
export function validateConfig(obj) {
  if (!obj || typeof obj !== 'object') return false
  if (!Array.isArray(obj.models) || obj.models.length === 0) return false
  for (const model of obj.models) {
    if (!model.name || typeof model.name !== 'string') return false
    if (!model.endpoint || typeof model.endpoint !== 'string') return false
    if (!isValidEndpoint(model.endpoint)) return false
    if (typeof model.api_key !== 'string') return false
  }
  if (!Array.isArray(obj.prompts)) return false
  for (const prompt of obj.prompts) {
    if (!prompt.label || typeof prompt.label !== 'string') return false
    if (typeof prompt.systemPrompt !== 'string') return false
  }
  return true
}

// Load config from localStorage
export function loadConfig() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (validateConfig(parsed)) {
        config.set(parsed)
        return true
      }
    }
  } catch (e) {
    console.error('Failed to load config:', e)
  }
  config.set(defaultConfig)
  return false
}

// Save config to localStorage
export function saveConfig(cfg) {
  if (!validateConfig(cfg)) return false
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg))
    config.set(cfg)
    return true
  } catch (e) {
    console.error('Failed to save config:', e)
    return false
  }
}

export function getDefaultConfig() {
  return { ...defaultConfig }
}

// Redact API keys for safe download/sharing
function redactConfig(cfg) {
  if (!cfg) return cfg
  return {
    ...cfg,
    models: cfg.models.map(m => ({
      ...m,
      api_key: 'YOUR_API_KEY_HERE'
    }))
  }
}

export function getDownloadableConfig() {
  let currentConfig = null
  const unsubscribe = config.subscribe(value => currentConfig = value)()
  return redactConfig(currentConfig || defaultConfig)
}

const THEME_KEY = 'appTheme'

export function loadTheme() {
  const stored = localStorage.getItem(THEME_KEY)
  const savedTheme = stored === 'dark' || stored === 'light' ? stored : 'light'
  theme.set(savedTheme)
  document.documentElement.setAttribute('data-theme', savedTheme)
}

export function saveTheme(newTheme) {
  localStorage.setItem(THEME_KEY, newTheme)
  theme.set(newTheme)
  document.documentElement.setAttribute('data-theme', newTheme)
}

export function toggleTheme() {
  let current = 'light'
  const unsubscribe = theme.subscribe(v => current = v)()
  const next = current === 'light' ? 'dark' : 'light'
  saveTheme(next)
}
