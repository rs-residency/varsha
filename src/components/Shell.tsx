import { ReactNode, useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Home, CalendarDays, Swords, Trophy, BarChart3, User, Settings as Cog, Flame } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { LevelUp, Toasts } from './Overlays'
import { Modal, Ring, Backdrop, Counter } from './ui'
import { Avatar } from './Avatar'
import { sfx } from '../lib/sound'
import { today } from '../lib/dates'
import { rankColor } from '../lib/analytics'

const DESKTOP = [{ to: '/', icon: Home, label: 'Home' }, { to: '/quests', icon: Swords, label: 'Quests' }, { to: '/calendar', icon: CalendarDays, label: 'Calendar' }, { to: '/achievements', icon: Trophy, label: 'Trophies' },
  { to: '/analytics', icon: BarChart3, label: 'Stats' }, { to: '/profile', icon: User, label: 'Profile' }, { to: '/settings', icon: Cog, label: 'Settings' }]
const MOBILE = [DESKTOP[0], DESKTOP[1], DESKTOP[2], DESKTOP[4], { ...DESKTOP[5], label: 'Me' }]

export function Shell({ children }: { children: ReactNode }) {
  const { settings, profile, levelInfo, stats, summaries } = useGame(); const loc = useLocation(); const nav = useNavigate(); const [results, setResults] = useState(false)
  useEffect(() => { const h = (e: MouseEvent) => { if ((e.target as HTMLElement)?.closest?.('.btn,.chip,.qcheck,[role=switch]')) sfx.click() }; document.addEventListener('click', h, true); return () => document.removeEventListener('click', h, true) }, [])
  // warm the other pages in the background so navigation is instant
  useEffect(() => { const go = () => { import('../pages/QuestsPage'); import('../pages/CalendarPage'); import('../pages/AnalyticsPage'); import('../pages/ProfilePage'); import('../pages/AchievementsPage'); import('../pages/DayPage'); import('../pages/SettingsPage') }
    const w = window as any; const id = w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 3000 }) : setTimeout(go, 1500); return () => (w.cancelIdleCallback ? w.cancelIdleCallback(id) : clearTimeout(id)) }, [])
  useEffect(() => { document.documentElement.classList.toggle('no-anim', settings?.animations_enabled === false) }, [settings?.animations_enabled])
  useEffect(() => { const check = () => { const d = today(); const sm = summaries.get(d)
      if (new Date().getHours() >= (settings?.results_hour ?? 21) && !localStorage.getItem('lq-results-' + d) && sm && sm.quests_completed > 0) setResults(true) }
    check(); const t = setInterval(check, 60000); return () => clearInterval(t) }, [summaries, settings?.results_hour])
  const closeResults = (go: boolean) => { localStorage.setItem('lq-results-' + today(), '1'); setResults(false); if (go) nav('/day/' + today()) }
  const sm = summaries.get(today())
  return <div className="min-h-[100dvh]">
    <Backdrop />
    <aside className="hidden lg:flex fixed left-4 top-4 bottom-4 w-64 glass z-20 flex-col p-4">
      <div className="flex items-center gap-3 px-2 py-2 mb-4"><Avatar size={44} /><div className="min-w-0"><div className="font-bold truncate">{profile?.player_name}</div><div className="text-xs muted">Level {levelInfo.cur.level} · {levelInfo.title}</div></div></div>
      <nav className="flex flex-col gap-1" aria-label="Main">{DESKTOP.map(n => <NavLink key={n.to} to={n.to} end={n.to === '/'} className="press flex items-center gap-3 px-3.5 py-3 rounded-2xl text-[.95rem] font-semibold transition-colors"
        style={({ isActive }) => isActive ? { background: 'linear-gradient(120deg, rgb(var(--accent) / .28), rgb(var(--accent2) / .16))', color: 'rgb(var(--accent))', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .2)' } : { opacity: .85 }}><n.icon size={20} />{n.label}</NavLink>)}</nav>
      <div className="mt-auto glass-inner px-3.5 py-3 text-sm flex items-center gap-2"><Flame size={17} color="#ff9f0a" /><b className="tnum">{stats.current_streak}</b> day streak</div>
    </aside>
    <div className="relative z-10 lg:pl-[17rem]"><main key={loc.pathname} className="mx-auto w-full max-w-xl md:max-w-3xl lg:max-w-5xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pad-safe lg:pb-10">{children}</main></div>
    <nav className="lg:hidden fixed z-30 left-3 right-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] mx-auto max-w-md glass dock flex p-1.5" style={{ borderRadius: 999 }} aria-label="Main">
      {MOBILE.map(n => <NavLink key={n.to} to={n.to} end={n.to === '/'} aria-label={n.label} className="relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 rounded-full text-[.66rem] font-semibold press select-none">
        {({ isActive }) => <>{isActive && <motion.span layoutId="dock-pill" className="absolute inset-0 rounded-full" style={{ background: 'linear-gradient(140deg, rgb(var(--accent) / .32), rgb(var(--accent2) / .2))', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .28), 0 6px 18px -8px rgb(var(--accent) / .8)' }} transition={{ type: 'spring', damping: 24, stiffness: 340 }} />}
          <span className="relative flex flex-col items-center gap-0.5" style={{ color: isActive ? 'rgb(var(--ink))' : undefined, opacity: isActive ? 1 : .62, transition: 'color .25s, opacity .25s' }}><n.icon size={22} strokeWidth={isActive ? 2.4 : 1.9} />{n.label}</span></>}</NavLink>)}
    </nav>
    <LevelUp /><Toasts />
    <Modal open={results} onClose={() => closeResults(false)} title="Your daily results">{sm && <div className="text-center grid gap-3 justify-items-center">
      <Ring pct={Number(sm.completion_pct)} size={136} stroke={12} id="res"><div><div className="text-3xl font-black"><Counter value={Math.round(Number(sm.completion_pct))} suffix="%" /></div><div className="text-xs muted">today</div></div></Ring>
      <div className="text-5xl font-black" style={{ color: rankColor[sm.rank || 'D'] }}>{sm.rank} rank</div><div className="font-semibold">+{sm.xp_earned} XP · {sm.quests_completed}/{sm.quests_total} quests</div>
      <div className="flex gap-2 w-full mt-2"><button className="btn flex-1" onClick={() => closeResults(false)}>Later</button><button className="btn btn-primary flex-1" onClick={() => closeResults(true)}>Full report</button></div></div>}</Modal>
  </div>
}
