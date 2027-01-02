import { ReactNode, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { signedUrl } from '../lib/supabase'
import { useCountUp } from '../lib/hooks'

export const Glass = ({ children, className = '', ...p }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) => <div className={`glass min-w-0 ${className}`} {...p}>{children}</div>
export const Title = ({ children, right }: { children: ReactNode; right?: ReactNode }) => <div className="flex items-center justify-between gap-3 mb-3.5"><h2 className="text-[1.15rem] font-bold tracking-tight">{children}</h2>{right}</div>
export const PageHeader = ({ title, sub, eyebrow, right }: { title: ReactNode; sub?: ReactNode; eyebrow?: ReactNode; right?: ReactNode }) => <header className="flex items-end justify-between gap-3 pt-1 pb-1">
  <div className="min-w-0">{eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}<h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-[-.025em]">{title}</h1>{sub && <p className="muted mt-1 text-[.95rem]">{sub}</p>}</div>{right && <div className="flex items-center gap-2 shrink-0 pb-1">{right}</div>}</header>
export const Empty = ({ icon, title, hint }: { icon?: ReactNode; title: string; hint?: string }) => <div className="text-center py-8 px-4 muted">{icon && <div className="flex justify-center mb-3"><span className="w-14 h-14 rounded-2xl glass-inner flex items-center justify-center">{icon}</span></div>}<p className="font-semibold text-ink">{title}</p>{hint && <p className="text-sm mt-1">{hint}</p>}</div>
export const Spinner = () => <div className="flex justify-center py-16"><div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-accent animate-spin" role="status" aria-label="Loading" /></div>
export const Skeleton = ({ className = '' }: { className?: string }) => <div className={`skel ${className}`} aria-hidden />
export const PageSkeleton = () => <div className="grid gap-4" aria-busy="true" aria-label="Loading"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-44" /><Skeleton className="h-32" /><Skeleton className="h-56" /></div>
export const Counter = ({ value, suffix = '', className = '' }: { value: number; suffix?: string; className?: string }) => { const v = useCountUp(value); return <span className={`tnum ${className}`}>{v.toLocaleString()}{suffix}</span> }

export function Ring({ pct, size = 120, stroke = 10, children, id = 'r' }: { pct: number; size?: number; stroke?: number; children?: ReactNode; id?: string }) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r; const gid = `grad-${id}-${size}`
  return <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
    <svg width={size} height={size} className="-rotate-90" style={{ overflow: 'visible' }}><defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(var(--accent))" /><stop offset="1" stopColor="rgb(var(--accent2))" /></linearGradient></defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--ink) / .12)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(100, pct)) / 100)}
        style={{ transition: 'stroke-dashoffset 1s var(--ease)', filter: 'drop-shadow(0 0 7px rgb(var(--accent) / .6))' }} /></svg>
    <div className="absolute inset-0 flex items-center justify-center text-center">{children}</div></div>
}
export const Bar = ({ pct }: { pct: number }) => <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [open, onClose])
  return <AnimatePresence>{open && <motion.div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 bg-black/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }} onClick={onClose}>
    <motion.div role="dialog" aria-modal="true" aria-label={title} className={`glass w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[88dvh] overflow-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]`} initial={{ y: 60, scale: .96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
      transition={{ type: 'spring', damping: 26, stiffness: 320 }} onClick={e => e.stopPropagation()}>
      <div className="flex items-center justify-between mb-3"><h3 className="text-lg font-bold">{title}</h3><button className="btn icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button></div>
      <div>{children}</div></motion.div></motion.div>}</AnimatePresence>
}
export function SignedImg({ path, className = '', alt = '' }: { path?: string | null; className?: string; alt?: string }) {
  const [u, setU] = useState<string | null>(null)
  useEffect(() => { let on = true; if (path) signedUrl(path).then(x => on && setU(x)); return () => { on = false } }, [path])
  return u ? <img src={u} alt={alt} className={className} loading="lazy" /> : null
}
export const Label = ({ children }: { children: ReactNode }) => <label className="block text-[.82rem] font-medium muted mb-1.5">{children}</label>
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="relative w-[3.1rem] h-[1.85rem] rounded-full shrink-0 transition-colors duration-300" style={{ background: on ? 'linear-gradient(90deg, rgb(var(--accent)), rgb(var(--accent2)))' : 'rgb(var(--glass-rgb) / .26)', boxShadow: on ? '0 0 16px rgb(var(--accent) / .5)' : 'inset 0 1px 2px rgb(0 0 0 / .25)' }}>
    <span className="absolute top-[.2rem] w-[1.45rem] h-[1.45rem] rounded-full bg-white shadow-md" style={{ left: on ? '1.45rem' : '.2rem', transition: 'left .35s var(--spring)' }} /></button>
}
export const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => <div className="flex items-center justify-between gap-4 py-2.5"><div className="min-w-0"><div className="font-medium">{label}</div>{hint && <div className="text-sm muted">{hint}</div>}</div>{children}</div>
export const Backdrop = () => <><div className="bg-base" aria-hidden /><div className="bg-glow" aria-hidden /></>

export function Segmented<T extends string>({ value, onChange, options, id = 'seg', label }: { value: T; onChange: (v: T) => void; options: { v: T; label: string }[]; id?: string; label?: string }) {
  return <div className="seg" role="tablist" aria-label={label}>{options.map(o => <button key={o.v} role="tab" aria-selected={value === o.v} onClick={() => onChange(o.v)}>
    {value === o.v && <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ type: 'spring', damping: 26, stiffness: 380 }} />}<span>{o.label}</span></button>)}</div>
}
