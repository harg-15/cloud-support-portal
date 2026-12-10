import { useEffect, useRef, useState } from 'react'

const DURATION_MS = 700

function motionAllowed() {
  return window.matchMedia('(prefers-reduced-motion: no-preference)').matches
}

/**
 * Counts from the last shown value up (or down) to `target`, easing out.
 * Jumps straight there when the user prefers reduced motion.
 */
export default function useCountUp(target: number) {
  const animate = motionAllowed()
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    if (!animate) {
      from.current = target
      return undefined
    }
    const start = performance.now()
    const begin = from.current
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION_MS)
      const eased = 1 - (1 - progress) ** 3
      const value = Math.round(begin + (target - begin) * eased)
      from.current = value
      setShown(value)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, animate])

  return animate ? shown : target
}
