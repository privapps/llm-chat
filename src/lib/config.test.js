import { describe, expect, it } from 'vitest'
import { getDefaultConfig } from './config.js'

describe('getDefaultConfig', () => {
  it('returns the built-in gpt-5-mini configuration', () => {
    expect(getDefaultConfig()).toEqual({
      models: [
        {
          name: 'gpt-5-mini',
          endpoint: 'https://api.openai.com/v1/chat/completions',
          api_key: 'YOUR_API_KEY_HERE',
          model: 'gpt-5-mini',
          reasoning: {
            effort: 'medium'
          }
        }
      ],
      prompts: [
        {
          label: 'Friendly Assistant',
          systemPrompt: 'You are a friendly and helpful assistant.'
        },
        {
          label: 'LLM writer',
          systemPrompt: 'Act as an expert Prompt Engineer. Transform the user\'s input into a concise, high-impact prompt by defining a specific AI persona, clear task steps, necessary context, and strict output constraints. Output ONLY the optimized prompt with no extra commentary.'
        }
      ]
    })
  })
})
