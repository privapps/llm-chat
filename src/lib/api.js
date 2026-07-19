// OpenAI-compatible API calls with retry logic
// Based on plan/script.js callLLM pattern

// Rate limiting: track last request time per model endpoint
const lastRequestTime = new Map()
const RATE_LIMIT_MS = 2000 // Minimum 2 seconds between requests

// Simple rate limiter
function checkRateLimit(endpoint) {
  const now = Date.now()
  const lastTime = lastRequestTime.get(endpoint) || 0
  if (now - lastTime < RATE_LIMIT_MS) {
    return false
  }
  lastRequestTime.set(endpoint, now)
  return true
}

// Clear rate limiter state (for testing)
export function clearRateLimitState() {
  lastRequestTime.clear()
}

// Sanitize error messages to prevent info leakage
function sanitizeError(error) {
  const msg = error.message || 'Unknown error'
  return msg
    .replace(/Bearer\s+[^\s]+/gi, '******')
    .replace(/api[_-]?key[=:]\s*[^\s&]+/gi, 'api_key=[REDACTED]')
    .replace(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, '[IP]')
}

const ASYNC_POLL_INTERVAL = 5000
const ASYNC_TIMEOUT = 900000

export function isAsyncEndpoint(endpoint) {
  try {
    const url = new URL(endpoint, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
    return url.pathname.includes('/async/')
  } catch {
    return false
  }
}

export function getAsyncBaseURL(endpoint) {
  const url = new URL(endpoint, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
  const asyncIndex = url.pathname.indexOf('/async/')
  if (asyncIndex === -1) {
    return url.origin
  }

  const prefixPath = url.pathname.slice(0, asyncIndex)
  return `${url.origin}${prefixPath}`
}

// Detect Responses API endpoints, including async wrappers around them.
export function isResponsesEndpoint(endpoint) {
  try {
    const url = new URL(endpoint, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
    const decodedPath = decodeURIComponent(url.pathname).replace(/\/+$/, '')
    if (decodedPath.endsWith('/responses')) {
      return true
    }

    const nestedEndpoint = url.searchParams.get('endpoint')
    if (nestedEndpoint) {
      return isResponsesEndpoint(nestedEndpoint)
    }
  } catch {
    return false
  }

  return false
}

function extractResponsesContent(data) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text
  }

  for (const item of data?.output || []) {
    if (item?.type !== 'message' || !Array.isArray(item.content)) {
      continue
    }

    const text = item.content
      .map(part => part?.text || '')
      .join('')
      .trim()

    if (text) {
      return text
    }
  }

  return null
}

function extractResponseReasoning(data, useResponsesEndpoint) {
  const reasoning = useResponsesEndpoint
    ? data.output?.find(item => item?.type === 'reasoning') || null
    : data.choices?.[0]?.message?.reasoning || null

  if (!reasoning || typeof reasoning === 'string') {
    return reasoning
  }
  if (reasoning.effort) {
    return reasoning.effort
  }
  if (Array.isArray(reasoning.summary)) {
    const summary = reasoning.summary
      .map(item => item?.text || '')
      .filter(Boolean)
      .join('\n')
    if (summary) {
      return summary
    }
  }
  return reasoning
}

async function pollForResult(uuid, baseURL) {
  const start = Date.now()
  await new Promise(resolve => setTimeout(resolve, ASYNC_POLL_INTERVAL))

  while (Date.now() - start < ASYNC_TIMEOUT) {
    const response = await fetch(`${baseURL}/data?key=${encodeURIComponent(uuid)}`)
    if (response.ok) {
      return response.json()
    }
    if (response.status !== 404) {
      throw new Error(`Poll error: ${response.status}`)
    }
    await new Promise(resolve => setTimeout(resolve, ASYNC_POLL_INTERVAL))
  }

  throw new Error('Async timeout: result not ready within 15 minutes')
}

export async function callLLM(model, systemPrompt, messages, options = {}) {
  const { maxRetries = 3, timeout = 600000, onAsyncAccepted } = options
  const start = Date.now()
  const useResponsesEndpoint = isResponsesEndpoint(model.endpoint)
  const today = new Date().toISOString().split('T')[0]

  if (!checkRateLimit(model.endpoint)) {
    throw new Error('Rate limit: please wait before sending another request')
  }

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const body = useResponsesEndpoint
        ? {
            model: model.model,
            instructions: `Today is ${today}\n\n${systemPrompt}`,
            input: messages,
            stream: false
          }
        : {
            model: model.model,
            messages: [{ role: 'system', content: `Today is ${today}\n\n${systemPrompt}` }, ...messages],
            stream: false
          }

      if (model.reasoning) {
        body.reasoning = model.reasoning
      }

      let response
      try {
        response = await fetch(model.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${model.api_key}`
          },
          body: JSON.stringify(body),
          signal: controller.signal
        })
      } finally {
        clearTimeout(timeoutId)
      }

      if (response.status === 202) {
        const { id: uuid } = await response.json()
        if (!uuid) {
          throw new Error('Async endpoint returned no UUID')
        }

        const asyncURL = `${getAsyncBaseURL(model.endpoint)}/data?key=${encodeURIComponent(uuid)}`
        onAsyncAccepted?.({ url: asyncURL, id: uuid })

        const raw = await pollForResult(uuid, getAsyncBaseURL(model.endpoint))
        const data = raw.data || raw
        const content = useResponsesEndpoint
          ? extractResponsesContent(data)
          : data.choices?.[0]?.message?.content

        if (!content) {
          throw new Error('No content in async response')
        }
        if (content.includes('\n') && content.includes('data: ')) {
          throw new Error('Streaming error')
        }

        return {
          content,
          model: model.name,
          reasoning: extractResponseReasoning(data, useResponsesEndpoint) ||
            (model.reasoning ? model.reasoning.effort || null : null),
          duration: ((Date.now() - start) / 1000).toFixed(1)
        }
      }

      if (!response.ok) {
        if (response.status === 429) {
          if (attempt < maxRetries - 1) {
            await new Promise(resolve => setTimeout(resolve, 2000))
            continue
          }
          throw new Error('Rate limit exceeded')
        }

        if (response.status === 401 || response.status === 403) {
          throw new Error('Authentication error - check your API key')
        }

        if (attempt < maxRetries - 1) {
          await new Promise(resolve => setTimeout(resolve, attempt * 1000))
          continue
        }
        throw new Error(`API error (${response.status})`)
      }

      const raw = await response.json()
      const data = raw.data || raw
      const content = useResponsesEndpoint
        ? extractResponsesContent(data)
        : data.choices?.[0]?.message?.content

      if (!content) {
        throw new Error('No content in response')
      }
      if (content.includes('\n') && content.includes('data: ')) {
        throw new Error('Streaming error')
      }

      return {
        content,
        model: model.name,
        reasoning: extractResponseReasoning(data, useResponsesEndpoint) ||
          (model.reasoning ? model.reasoning.effort || null : null),
        duration: ((Date.now() - start) / 1000).toFixed(1)
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Request timed out')
      }
      if (error.message === 'Failed to fetch' ||
          error.message === 'Streaming error') {
        if (attempt < maxRetries - 1) {
          await new Promise(resolve => setTimeout(resolve, attempt * 1000))
          continue
        }
      }

      throw new Error(sanitizeError(error))
    }
  }

  throw new Error('Max retries exceeded')
}
