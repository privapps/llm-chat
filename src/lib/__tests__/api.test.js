import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { callLLM, clearRateLimitState } from '../api.js'

// Mock fetch globally
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

// Helper to create mock response
function createMockResponse(body, ok = true, status = 200) {
  return {
    ok,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body))
  }
}

// Counter for unique endpoints
let endpointCounter = 0
function uniqueEndpoint(type = 'chat/completions') {
  endpointCounter++
  return `https://api.test${endpointCounter}.com/v1/${type}`
}

describe('callLLM', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    endpointCounter = 0
    clearRateLimitState()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('Chat Completions API (default)', () => {
    it('should send correct request body format', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'gpt-4',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4'
      }
      const mockResponse = {
        choices: [{ message: { content: 'Hello!' } }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      const messages = [{ role: 'user', content: 'Hi' }]
      await callLLM(model, 'You are helpful', messages)

      expect(mockFetch).toHaveBeenCalledWith(
        endpoint,
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer test-key'
          }
        })
      )

      const body = JSON.parse(mockFetch.mock.calls[0][1].body)
      const today = new Date().toISOString().split('T')[0]
      expect(body).toEqual({
        model: 'gpt-4',
        messages: [
          { role: 'system', content: `Today is ${today}\n\nYou are helpful` },
          { role: 'user', content: 'Hi' }
        ],
        stream: false
      })
    })

    it('should parse response correctly', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'gpt-4',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4'
      }
      const mockResponse = {
        choices: [{ message: { content: 'Test response' } }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      const result = await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      expect(result).toEqual({
        content: 'Test response',
        model: 'gpt-4',
        reasoning: null,
        duration: expect.any(String)
      })
    })

    it('should include reasoning in request when configured', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'gpt-4',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4',
        reasoning: { effort: 'high' }
      }
      const mockResponse = {
        choices: [{ message: { content: 'Response', reasoning: 'My thinking' } }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      const body = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(body.reasoning).toEqual({ effort: 'high' })
    })

    it('should extract reasoning from response', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'gpt-4',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4'
      }
      const mockResponse = {
        choices: [{ message: { content: 'Answer', reasoning: 'Thinking process' } }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      const result = await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      expect(result.reasoning).toBe('Thinking process')
    })
  })

  describe('Responses API', () => {
    it('should send correct request body format', async () => {
      const endpoint = uniqueEndpoint('responses')
      const model = {
        name: 'gpt-4o',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4o'
      }
      const mockResponse = {
        id: 'resp_abc123',
        output: [{ type: 'message', content: [{ type: 'output_text', text: 'Hello!' }] }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      const messages = [{ role: 'user', content: 'Hi' }]
      await callLLM(model, 'You are helpful', messages)

      const body = JSON.parse(mockFetch.mock.calls[0][1].body)
      const today = new Date().toISOString().split('T')[0]
      expect(body).toEqual({
        model: 'gpt-4o',
        input: [{ role: 'user', content: 'Hi' }],
        instructions: `Today is ${today}\n\nYou are helpful`,
        stream: false
      })
    })

    it('should parse response correctly', async () => {
      const endpoint = uniqueEndpoint('responses')
      const model = {
        name: 'gpt-4o',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4o'
      }
      const mockResponse = {
        id: 'resp_abc123',
        output: [{ type: 'message', content: [{ type: 'output_text', text: 'Test response' }] }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      const result = await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      expect(result).toEqual({
        content: 'Test response',
        model: 'gpt-4o',
        reasoning: null,
        duration: expect.any(String)
      })
    })

    it('should not include previous_response_id in request body', async () => {
      const endpoint = uniqueEndpoint('responses')
      const model = {
        name: 'gpt-4o',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4o'
      }
      const mockResponse = {
        id: 'resp_abc123',
        output: [{ type: 'message', content: [{ type: 'output_text', text: 'Response' }] }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      const body = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(body).not.toHaveProperty('previous_response_id')
    })

    it('should include reasoning in request when configured', async () => {
      const endpoint = uniqueEndpoint('responses')
      const model = {
        name: 'gpt-4o',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4o',
        reasoning: { effort: 'medium' }
      }
      const mockResponse = {
        id: 'resp_abc123',
        output: [{ type: 'message', content: [{ type: 'output_text', text: 'Response' }] }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      const body = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(body.reasoning).toEqual({ effort: 'medium' })
    })

    it('should extract reasoning from response', async () => {
      const endpoint = uniqueEndpoint('responses')
      const model = {
        name: 'gpt-4o',
        endpoint,
        api_key: 'test-key',
        model: 'gpt-4o'
      }
      const mockResponse = {
        id: 'resp_abc123',
        output: [
          { type: 'reasoning', summary: [{ text: 'My thinking' }] },
          { type: 'message', content: [{ type: 'output_text', text: 'Answer' }] }
        ]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      const result = await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      expect(result.reasoning).toBe('My thinking')
    })
  })

  describe('Error handling', () => {
    it('should throw on 401 unauthorized', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'test',
        endpoint,
        api_key: 'test-key',
        model: 'test'
      }
      mockFetch.mockResolvedValueOnce(createMockResponse({}, false, 401))

      await expect(
        callLLM(model, 'System', [{ role: 'user', content: 'Test' }])
      ).rejects.toThrow('Authentication error')
    })

    it('should throw on 403 forbidden', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'test',
        endpoint,
        api_key: 'test-key',
        model: 'test'
      }
      mockFetch.mockResolvedValueOnce(createMockResponse({}, false, 403))

      await expect(
        callLLM(model, 'System', [{ role: 'user', content: 'Test' }])
      ).rejects.toThrow('Authentication error')
    })

    it('should retry on 429 rate limit', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'test',
        endpoint,
        api_key: 'test-key',
        model: 'test'
      }
      mockFetch
        .mockResolvedValueOnce(createMockResponse({}, false, 429))
        .mockResolvedValueOnce(createMockResponse({ choices: [{ message: { content: 'OK' } }] }))

      const result = await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      expect(result.content).toBe('OK')
      expect(mockFetch).toHaveBeenCalledTimes(2)
    })

    it('should throw on no content in response', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'test',
        endpoint,
        api_key: 'test-key',
        model: 'test'
      }
      mockFetch.mockResolvedValueOnce(createMockResponse({ choices: [] }))

      await expect(
        callLLM(model, 'System', [{ role: 'user', content: 'Test' }])
      ).rejects.toThrow('No content in response')
    })

    it('should detect streaming error and retry', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'test',
        endpoint,
        api_key: 'test-key',
        model: 'test'
      }
      // All retries return streaming error content
      mockFetch
        .mockResolvedValueOnce(
          createMockResponse({ choices: [{ message: { content: 'data: chunk\nmore data' } }] })
        )
        .mockResolvedValueOnce(
          createMockResponse({ choices: [{ message: { content: 'data: chunk\nmore data' } }] })
        )
        .mockResolvedValueOnce(
          createMockResponse({ choices: [{ message: { content: 'data: chunk\nmore data' } }] })
        )

      await expect(
        callLLM(model, 'System', [{ role: 'user', content: 'Test' }])
      ).rejects.toThrow('Streaming error')
    })
  })

  describe('Wrapped response format', () => {
    it('should handle { data: { choices: [...] } } format', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'test',
        endpoint,
        api_key: 'test-key',
        model: 'test'
      }
      const mockResponse = {
        data: { choices: [{ message: { content: 'Wrapped response' } }] }
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      const result = await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      expect(result.content).toBe('Wrapped response')
    })
  })

  describe('Endpoint detection', () => {
    it('should use Responses API for /responses endpoint', async () => {
      const endpoint = uniqueEndpoint('responses')
      const model = {
        name: 'test',
        endpoint,
        api_key: 'key',
        model: 'test'
      }
      const mockResponse = {
        id: 'resp_123',
        output: [{ type: 'message', content: [{ type: 'output_text', text: 'Response API' }] }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      const body = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(body).toHaveProperty('input')
      expect(body).toHaveProperty('instructions')
      expect(body).not.toHaveProperty('messages')
    })

    it('should use Chat Completions for /chat/completions endpoint', async () => {
      const endpoint = uniqueEndpoint('chat/completions')
      const model = {
        name: 'test',
        endpoint,
        api_key: 'key',
        model: 'test'
      }
      const mockResponse = {
        choices: [{ message: { content: 'Chat API' } }]
      }
      mockFetch.mockResolvedValueOnce(createMockResponse(mockResponse))

      await callLLM(model, 'System', [{ role: 'user', content: 'Test' }])

      const body = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(body).toHaveProperty('messages')
      expect(body).not.toHaveProperty('input')
    })
  })
})
