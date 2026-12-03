import { useCallback, useEffect, useState } from 'react'
import { parseApiError } from '../api/errors.js'

/**
 * Runs `load` (memoise it with useCallback) and re-runs it when it changes or
 * on retry(). Data from the previous run stays available while loading.
 */
export default function useRequest(load) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ load: null, attempt: -1, data: undefined, error: null })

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
  }, [load, attempt])

  const loading = result.load !== load || result.attempt !== attempt
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  const setData = useCallback(
    (data) => setResult((previous) => ({ ...previous, data })),
    [],
  )

  return { data: result.data, error: loading ? null : result.error, loading, retry, setData }
}
