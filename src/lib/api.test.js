import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

describe('isAsyncEndpoint', () => {
  let isAsyncEndpoint

  beforeEach(async () => {
    vi.resetModules()
    const mod = await import('./api.js')
    isAsyncEndpoint = mod.isAsyncEndpoint
  })

  it('returns true for endpoints with /async/ in path', () => {
    expect(isAsyncEndpoint('http://localhost:8899/async/https%3A%2F%2Fapi.openai.com%2Fv1%2Fchat%2Fcompletions')).toBe(true)
    expect(isAsyncEndpoint('https://example.com/async/some/path')).toBe(true)
  })

  it('returns false for endpoints without /async/ in path', () => {
    expect(isAsyncEndpoint('https://api.openai.com/v1/chat/completions')).toBe(false)
    expect(isAsyncEndpoint('http://localhost:8235/v1')).toBe(false)
  })

  it('returns false for invalid URLs', () => {
    expect(isAsyncEndpoint('')).toBe(false)
    expect(isAsyncEndpoint('not-a-url')).toBe(false)
  })
})

describe('isResponsesEndpoint', () => {
  let isResponsesEndpoint

  beforeEach(async () => {
    vi.resetModules()
    const mod = await import('./api.js')
    isResponsesEndpoint = mod.isResponsesEndpoint
  })

  it('returns true for responses endpoints', () => {
    expect(isResponsesEndpoint('https://api.openai.com/v1/responses')).toBe(true)
    expect(isResponsesEndpoint('http://localhost:8235/v1/responses')).toBe(true)
  })

  it('returns true for async wrappers targeting responses endpoints', () => {
    expect(isResponsesEndpoint('https://example.com/async/?endpoint=https://api.openai.com/v1/responses')).toBe(true)
  })

  it('returns false for non-responses endpoints', () => {
    expect(isResponsesEndpoint('https://api.openai.com/v1/chat/completions')).toBe(false)
    expect(isResponsesEndpoint('https://example.com/async/?endpoint=https://api.openai.com/v1/chat/completions')).toBe(false)
  })
})

describe('getAsyncBaseURL', () => {
  let getAsyncBaseURL

  beforeEach(async () => {
    vi.resetModules()
    const mod = await import('./api.js')
    getAsyncBaseURL = mod.getAsyncBaseURL
  })

  it('extracts origin from async endpoint', () => {
    expect(getAsyncBaseURL('http://localhost:8899/async/https%3A%2F%2Fapi.openai.com%2Fv1')).toBe('http://localhost:8899')
    expect(getAsyncBaseURL('https://example.com/async/endpoint')).toBe('https://example.com')
  })

  it('preserves the async mount path before /async/', () => {
    expect(getAsyncBaseURL('https://0h0.alwaysdata.net/11m/async/?endpoint=https://api.kilo.ai/api/gateway/chat/completions')).toBe('https://0h0.alwaysdata.net/11m')
  })
})

describe('callLLM async handling', () => {
  let originalFetch

  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    originalFetch = global.fetch
  })

  afterEach(() => {
    global.fetch = originalFetch
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('handles 202 async response by polling for result', async () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000'
    const resultContent = 'Hello from async!'
    const fetchCalls = []

    global.fetch = vi.fn((...args) => {
      fetchCalls.push(args)
      if (fetchCalls.length === 1) {
        // First call: POST to async endpoint → 202
        return Promise.resolve({
          ok: false,
          status: 202,
          json: () => Promise.resolve({ id: uuid })
        })

      }
      // Poll call: returns result immediately
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          choices: [{ message: { content: resultContent, role: 'assistant' } }]
        })
      })
    })

    const { callLLM } = await import('./api.js')
    const promise = callLLM(
      {
        name: 'test-model',
        endpoint: 'https://0h0.alwaysdata.net/11m/async/?endpoint=https://api.kilo.ai/api/gateway/chat/completions',
        api_key: 'test-key',
        model: 'gpt-4'
      },
      'You are a test assistant.',
      [{ role: 'user', content: 'Hello' }],
      { maxRetries: 1, timeout: 30000 }
    )

    // Advance past the initial 5s poll delay
    await vi.advanceTimersByTimeAsync(5000)

    const result = await promise

    expect(result.content).toBe(resultContent)
    expect(result.model).toBe('test-model')
    expect(fetchCalls[1][0]).toBe('https://0h0.alwaysdata.net/11m/data?key=550e8400-e29b-41d4-a716-446655440000')
  })

  it('reports the async response URL as soon as the request is accepted', async () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000'
    const onAsyncAccepted = vi.fn()

    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 202,
        json: () => Promise.resolve({ id: uuid })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          choices: [{ message: { content: 'Done', role: 'assistant' } }]
        })
      })

    const { callLLM } = await import('./api.js')
    const promise = callLLM(
      {
        name: 'test-model',
        endpoint: 'https://0h0.alwaysdata.net/11m/async/?endpoint=https://api.kilo.ai/api/gateway/chat/completions',
        api_key: 'test-key',
        model: 'gpt-4'
      },
      'System prompt',
      [{ role: 'user', content: 'Hello' }],
      { maxRetries: 1, timeout: 30000, onAsyncAccepted }
    )

    await vi.advanceTimersByTimeAsync(0)
    expect(onAsyncAccepted).toHaveBeenCalledWith({
      id: uuid,
      url: `https://0h0.alwaysdata.net/11m/data?key=${uuid}`
    })

    await vi.advanceTimersByTimeAsync(5000)
    await expect(promise).resolves.toMatchObject({ content: 'Done' })
  })

  it('throws on async endpoint returning no UUID', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 202,
        json: () => Promise.resolve({})
      })

    const { callLLM } = await import('./api.js')
    await expect(callLLM(
      {
        name: 'test-model',
        endpoint: 'https://0h0.alwaysdata.net/11m/async/?endpoint=https://api.kilo.ai/api/gateway/chat/completions',
        api_key: 'test-key',
        model: 'gpt-4'
      },
      'System prompt',
      [{ role: 'user', content: 'Hello' }],
      { maxRetries: 1, timeout: 30000 }
    )).rejects.toThrow('Async endpoint returned no UUID')
  })

  it('throws on poll error (non-404 status)', async () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000'

    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 202,
        json: () => Promise.resolve({ id: uuid })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500
      })

    const { callLLM } = await import('./api.js')
    const promise = callLLM(
      {
        name: 'test-model',
        endpoint: 'https://0h0.alwaysdata.net/11m/async/?endpoint=https://api.kilo.ai/api/gateway/chat/completions',
        api_key: 'test-key',
        model: 'gpt-4'
      },
      'System prompt',
      [{ role: 'user', content: 'Hello' }],
      { maxRetries: 1, timeout: 30000 }
    )
    promise.catch(() => {})

    // Advance past the initial 5s poll delay
    await vi.advanceTimersByTimeAsync(5000)

    await expect(promise).rejects.toThrow('Poll error: 500')
  })
})

describe('callLLM responses handling', () => {
  let originalFetch

  beforeEach(() => {
    vi.resetModules()
    originalFetch = global.fetch
  })

  afterEach(() => {
    global.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('sends input as a message array and reads output_text', async () => {
    const fetchCalls = []

    global.fetch = vi.fn((...args) => {
      fetchCalls.push(args)
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          output_text: 'Hello from responses!'
        })
      })
    })

    const { callLLM } = await import('./api.js')
    const result = await callLLM(
      {
        name: 'test-model',
        endpoint: 'https://api.openai.com/v1/responses',
        api_key: 'test-key',
        model: 'gpt-4.1'
      },
      'You are a test assistant.',
      [{ role: 'user', content: 'Hello' }],
      { maxRetries: 1, timeout: 30000 }
    )

    const body = JSON.parse(fetchCalls[0][1].body)
    const today = new Date().toISOString().split('T')[0]
    expect(body).toMatchObject({
      model: 'gpt-4.1',
      instructions: `Today is ${today}\n\nYou are a test assistant.`,
      input: [{ role: 'user', content: 'Hello' }],
      stream: false
    })
    expect(body).not.toHaveProperty('messages')
    expect(result.content).toBe('Hello from responses!')
    expect(result.model).toBe('test-model')
  })
})
