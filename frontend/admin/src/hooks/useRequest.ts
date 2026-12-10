import { useCallback, useEffect, useState } from 'react'
import { parseApiError } from '../api/errors.ts'
import type { ApiProblem } from '../types.ts'

// How often list pages pick up new and changed tickets
export const AUTO_REFRESH_MS = 10_000

/**
 * Runs `load` (memoise it with useCallback) and re-runs it when it changes or
 * on retry(). Data from the previous run stays available while loading.
 *
 * With `refreshEvery` (ms) it also reloads in the background while the tab is
 * visible, and once more when the tab comes back. Background reloads don't
 * set `loading`, so the page updates in place.
 */
interface Result<T> {
  load: (() => Promise<T>) | null
  attempt: number
  data: T | undefined
  error: ApiProblem | null
}

export default function useRequest<T>(load: () => Promise<T>, { refreshEvery }: { refreshEvery?: number } = {}) {
  const [attempt, setAttempt] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState<Result<T>>({ load: null, attempt: -1, data: undefined, error: null })

  useEffect(() => {
    let active = true
    load().then(
      (data) => {
        if (active) setResult({ load, attempt, data, error: null })
      },
      (error) => {
        if (active) {
          setResult((previous) => ({ load, attempt, data: previous.data, error: parseApiError(error) }))
        }
      },
    )
    return () => {
      active = false
    }
  }, [load, attempt, refresh])

  useEffect(() => {
    if (!refreshEvery) return undefined

    const reload = () => {
      if (document.visibilityState === 'visible') setRefresh((n) => n + 1)
    }
    const timer = setInterval(reload, refreshEvery)
    document.addEventListener('visibilitychange', reload)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [refreshEvery])

  const loading = result.load !== load || result.attempt !== attempt
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  const setData = useCallback(
    (data: T) => setResult((previous) => ({ ...previous, data })),
    [],
  )

  return { data: result.data, error: loading ? null : result.error, loading, retry, setData }
}
