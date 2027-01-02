import { useEffect, useRef, useState } from 'react'
/** Smoothly counts a number up/down to `value`. Honors reduced-motion. */
export function useCountUp(value: number, ms = 650) {
  const [v, setV] = useState(value); const from = useRef(value)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('no-anim')) { setV(value); from.current = value; return }
    const a = from.current, b = value, t0 = performance.now(); let raf = 0
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / ms); const e = 1 - Math.pow(1 - k, 3); const x = a + (b - a) * e; setV(x); from.current = x; if (k < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return Math.round(v)
}
export function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => { const mq = window.matchMedia(q); const h = () => setM(mq.matches); mq.addEventListener('change', h); h(); return () => mq.removeEventListener('change', h) }, [q])
  return m
}
