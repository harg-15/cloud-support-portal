import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useRequest from '../hooks/useRequest.ts'

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  document.dispatchEvent(new Event('visibilitychange'))
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

describe('useRequest auto refresh', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setVisibility('visible')
  })

  afterEach(() => {
    vi.useRealTimers()
    setVisibility('visible')
  })

  it('reloads on the interval without going back to loading', async () => {
    let calls = 0
    const load = vi.fn(async () => ++calls)
    const { result } = renderHook(() => useRequest(load, { refreshEvery: 10_000 }))

    await advance(0)
    expect(result.current.data).toBe(1)

    await advance(10_000)
    expect(load).toHaveBeenCalledTimes(2)
    expect(result.current.data).toBe(2)
    expect(result.current.loading).toBe(false)
  })

  it('waits while the tab is hidden and catches up when it comes back', async () => {
    const load = vi.fn(async () => 'tickets')
    renderHook(() => useRequest(load, { refreshEvery: 10_000 }))
    await advance(0)

    act(() => setVisibility('hidden'))
    await advance(30_000)
    expect(load).toHaveBeenCalledTimes(1)

    act(() => setVisibility('visible'))
    await advance(0)
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('keeps the last data when a background reload fails', async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce('tickets')
      .mockRejectedValueOnce(new Error('Network Error'))
    const { result } = renderHook(() => useRequest(load, { refreshEvery: 10_000 }))
    await advance(0)

    await advance(10_000)
    expect(result.current.data).toBe('tickets')
    expect(result.current.error).not.toBeNull()
  })

  it('does not reload without refreshEvery', async () => {
    const load = vi.fn(async () => 'tickets')
    renderHook(() => useRequest(load))
    await advance(60_000)
    expect(load).toHaveBeenCalledTimes(1)
  })
})
