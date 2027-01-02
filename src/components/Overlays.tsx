import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trophy, Sparkles, Flame, Zap, AlertTriangle, Info } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { useFeedback } from '../context/FeedbackContext'
import { sfx } from '../lib/sound'

function Particles({ style, accent }: { style: string; accent: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!; const g = cv.getContext('2d')!; const dpr = window.devicePixelRatio || 1
    const fit = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr }; fit()
    const cols = [`rgb(${accent})`, '#ffd60a', '#ff9f0a', '#fff', '#5ac8fa', '#bf5af2']
    const n = style === 'minimal' ? 24 : 160
    const P = Array.from({ length: n }, () => style === 'rain'
      ? { x: Math.random() * cv.width, y: -Math.random() * cv.height, vx: (Math.random() - .5) * 1.5, vy: 2 + Math.random() * 4, r: 2 + Math.random() * 3, c: cols[Math.random() * cols.length | 0], life: 1 }
      : { x: cv.width / 2, y: cv.height / 2.3, vx: (Math.random() - .5) * 22 * dpr, vy: (Math.random() - .8) * 20 * dpr, r: (2 + Math.random() * 4) * dpr, c: cols[Math.random() * cols.length | 0], life: 1 })
    let raf = 0
    const tick = () => { g.clearRect(0, 0, cv.width, cv.height)
      for (const p of P) { p.x += p.vx; p.y += p.vy; p.vy += style === 'rain' ? 0 : .35 * dpr; p.vx *= .99; p.life -= .006
        if (p.life <= 0) continue; g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill() }
      raf = requestAnimationFrame(tick) }
    tick(); return () => cancelAnimationFrame(raf)
  }, [style, accent])
  return <canvas ref={ref} className="absolute inset-0 w-full h-full pointer-events-none" />
}

export function LevelUp() {
  const { levelUp, dismissLevelUp } = useFeedback(); const { settings, theme } = useGame()
  const anim = settings?.animations_enabled !== false
  useEffect(() => { if (!levelUp) return; const k = (e: KeyboardEvent) => e.key === 'Enter' && dismissLevelUp(); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [levelUp, dismissLevelUp])
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().replace(/ /g, ',')
  return <AnimatePresence>{levelUp && <motion.div className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-black/75 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Level up">
    {anim && <Particles style={theme?.config?.levelup || 'burst'} accent={accent || '10,132,255'} />}
    <motion.div className="glass relative text-center p-8 max-w-sm w-full" initial={anim ? { scale: .6, rotate: -4, opacity: 0 } : false} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', damping: 14, stiffness: 140 }}>
      <motion.div className="mx-auto w-20 h-20 rounded-full flex items-center justify-center mb-3" style={{ background: 'radial-gradient(circle, rgb(var(--accent)), rgb(var(--accent) / .3))', boxShadow: '0 0 60px rgb(var(--accent) / .8)' }}
        animate={anim ? { scale: [1, 1.12, 1] } : {}} transition={{ repeat: Infinity, duration: 1.8 }}><Trophy size={38} color="#fff" /></motion.div>
      <div className="muted text-sm font-medium">Level up</div>
      <motion.div className="text-7xl font-black tracking-tight my-1" initial={anim ? { y: 20, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={{ delay: .25 }}>{levelUp.level}</motion.div>
      <motion.div className="text-2xl font-bold" style={{ color: 'rgb(var(--accent))' }} initial={anim ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: .6 }}>{levelUp.title}</motion.div>
      <div className="mt-3 text-sm muted">{levelUp.xpGained.toLocaleString()} XP earned since your last level</div>
      <motion.ul className="mt-4 space-y-1.5 text-left" initial={anim ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
        {levelUp.rewards.map(r => <li key={r} className="glass-inner px-3 py-2 text-sm flex items-center gap-2"><Sparkles size={14} />{r}</li>)}</motion.ul>
      <button className="btn btn-primary mt-6 w-full" autoFocus onClick={() => { sfx.click(); dismissLevelUp() }}>Continue</button>
    </motion.div></motion.div>}</AnimatePresence>
}

const KIND = { xp: Zap, achievement: Trophy, streak: Flame, error: AlertTriangle, info: Info } as const
export function Toasts() {
  const { toasts } = useFeedback()
  return <div className="fixed z-[60] top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 flex flex-col gap-2 items-center pointer-events-none" aria-live="polite">
    <AnimatePresence>{toasts.map(t => { const I = KIND[t.kind]; return <motion.div key={t.id} layout initial={{ y: -20, opacity: 0, scale: .9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, y: -10 }}
      className="glass px-4 py-2.5 flex items-center gap-2 text-sm font-semibold" style={{ borderRadius: 999 }}><I size={16} color={t.kind === 'error' ? '#ff6961' : 'rgb(var(--accent))'} />{t.text}</motion.div> })}</AnimatePresence></div>
}
