import { describe, expect, it } from 'vitest'
import { getElapsedSeconds } from './elapsed.js'

describe('getElapsedSeconds', () => {
  it('returns whole elapsed seconds', () => {
    expect(getElapsedSeconds(1000, 12500)).toBe(11)
  })

  it('does not return a negative value', () => {
    expect(getElapsedSeconds(2000, 1000)).toBe(0)
  })

  it('returns zero for invalid timestamps', () => {
    expect(getElapsedSeconds('not a timestamp', 1000)).toBe(0)
  })
})
