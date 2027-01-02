import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Flame, Trophy, Eye, EyeOff, GripVertical, Maximize2, SlidersHorizontal, Check, Swords, Footprints, Dumbbell, Zap, ListChecks, Settings as Cog, ChevronRight } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { Glass, Title, Ring, Bar, Empty, PageHeader, Counter } from '../components/ui'
import { DayQuests } from '../components/QuestCards'
import { Avatar } from '../components/Avatar'
import { Heatmap } from '../components/Heatmap'
import { Icon } from '../lib/icons'
import { today, addDays, weekStart, monthStart, monthEnd, parse } from '../lib/dates'
import { rankColor, rangeStats } from '../lib/analytics'
import type { DashItem } from '../lib/types'

const DEFAULT: DashItem[] = [{ id: 'hero', wide: true }, { id: 'progress' }, { id: 'streak' }, { id: 'quests', wide: true }, { id: 'achievements' }, { id: 'stats' }, { id: 'heatmap', wide: true }]
const NAMES: Record<string, string> = { hero: 'Player', quests: 'Daily quests', progress: 'Daily progress', streak: 'Streak', achievements: 'Recent achievements', stats: 'Quick statistics', heatmap: 'Activity heatmap' }

function LevelRing({ pct, children }: { pct: number; children: React.ReactNode }) {
  return <Ring pct={pct} size={104} stroke={7} id="lvl">{children}</Ring>
}

export default function Dashboard() {
  const g = useGame(); const { settings, updateSettings } = g; const t = today(); const [edit, setEdit] = useState(false); const [drag, setDrag] = useState<string | null>(null)
  const saved = settings?.dashboard_layout?.length ? settings.dashboard_layout : DEFAULT
  const layout = [...saved.filter(i => NAMES[i.id]), ...DEFAULT.filter(d => !saved.some(s => s.id === d.id))]
  const save = (l: DashItem[]) => updateSettings({ dashboard_layout: l })
  const sum = g.summaries.get(t); const pct = sum ? Number(sum.completion_pct) : 0; const hour = new Date().getHours()
  const cols = (g.theme?.config?.columns ?? 2) as 1 | 2 | 3; const compact = !!g.theme?.config?.compact
  const GRID = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3' }; const SPAN = ['', '', 'md:col-span-2', 'md:col-span-3']
  const spanOf = (i: DashItem) => Math.min(cols, i.span ?? (i.wide ? 2 : 1))
  const recent = useMemo(() => g.achievements.filter(a => g.unlocked.has(a.id)).sort((a, b) => g.unlocked.get(b.id)!.localeCompare(g.unlocked.get(a.id)!)).slice(0, 4), [g.achievements, g.unlocked])
  const min = settings!.streak_min_pct
  const month = useMemo(() => rangeStats(monthStart(t), monthEnd(t), g.summaries, g.entries, g.habits, g.categories, min), [g.summaries, g.entries, g.habits, g.categories, min, t])
  const last7 = useMemo(() => rangeStats(addDays(t, -6), t, g.summaries, g.entries, g.habits, g.categories, min), [g.summaries, g.entries, g.habits, g.categories, min, t])
  const totalDone = useMemo(() => g.entries.reduce((a, e) => a + (e.completed ? 1 : 0), 0), [g.entries])
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(t), i))
  const live = g.habits.filter(h => !h.archived_at && (h.frequency?.type ?? 'daily') === 'daily').length
  const remaining = sum ? sum.quests_total - sum.quests_completed : live
  const nextTitle = g.levelInfo.next?.title
  const greet = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const sections: Record<string, JSX.Element> = {
    hero: <Glass className="p-5 h-full overflow-hidden">
      <div className="absolute -top-16 -right-10 w-56 h-56 rounded-full opacity-50 pointer-events-none" style={{ background: 'radial-gradient(circle, rgb(var(--accent) / .55), transparent 70%)' }} />
      <div className="relative flex items-center gap-4">
        <LevelRing pct={g.levelInfo.pct}><Avatar size={74} /></LevelRing>
        <div className="min-w-0 flex-1"><div className="eyebrow" style={{ color: 'rgb(var(--accent))' }}>Level {String(g.levelInfo.cur.level).padStart(2, '0')}</div>
          <div className="text-[1.7rem] leading-tight font-extrabold tracking-tight truncate gradient-text">{g.levelInfo.title}</div>
          <div className="text-sm muted mt-0.5 tnum"><Counter value={g.stats.total_xp} /> XP total</div></div></div>
      <div className="relative mt-4"><div className="flex justify-between text-[.82rem] mb-2 font-medium"><span className="tnum">{g.levelInfo.next ? <><Counter value={g.levelInfo.into} /> / {g.levelInfo.need.toLocaleString()} XP</> : 'Max level reached'}</span>
        <span className="muted truncate ml-2">{g.levelInfo.next ? `${(g.levelInfo.need - g.levelInfo.into).toLocaleString()} XP to ${nextTitle}` : ''}</span></div><Bar pct={g.levelInfo.pct} /></div>
      <div className="relative flex gap-2 mt-4 flex-wrap"><span className="glass-inner px-3 py-1.5 text-sm font-semibold flex items-center gap-1.5"><Flame size={15} color="#ff9f0a" /><Counter value={g.stats.current_streak} /> day streak</span>
        <span className="glass-inner px-3 py-1.5 text-sm font-semibold flex items-center gap-1.5"><Trophy size={15} color="#ffd60a" />{g.unlocked.size} trophies</span></div></Glass>,
    progress: <Glass className="p-5 h-full"><Title right={<Link to={`/day/${t}`} className="text-sm font-semibold flex items-center" style={{ color: 'rgb(var(--accent))' }}>Results<ChevronRight size={16} /></Link>}>Today</Title>
      <div className="flex items-center gap-5"><Ring pct={pct} size={108} stroke={10} id="day"><div><div className="text-[1.7rem] leading-none font-black"><Counter value={Math.round(pct)} suffix="%" /></div><div className="text-[.7rem] muted mt-1">complete</div></div></Ring>
        <div className="grid gap-2 text-sm min-w-0"><div className="flex items-center gap-2"><Zap size={16} color="#ffd60a" /><b className="tnum"><Counter value={sum?.xp_earned ?? 0} /></b> XP</div><div className="flex items-center gap-2"><ListChecks size={16} className="muted" /><b className="tnum">{remaining}</b> left</div>
          <div className="flex items-center gap-2">Rank <b className="text-2xl leading-none" style={{ color: rankColor[sum?.rank || 'D'] }}>{sum?.quests_completed ? sum.rank : '–'}</b></div></div></div>
      {hour >= 20 && <Link to={`/day/${t}`} className="btn btn-primary w-full mt-4">See your daily results</Link>}</Glass>,
    streak: <Glass className="p-5 h-full"><Title>Streak</Title><div className="flex items-end gap-2 mb-4"><Flame size={32} color="#ff9f0a" fill="#ff9f0a" style={{ filter: 'drop-shadow(0 0 10px rgba(255,159,10,.6))' }} /><span className="text-[2.6rem] font-black leading-none tnum"><Counter value={g.stats.current_streak} /></span><span className="muted mb-1 text-sm">days · best {g.stats.longest_streak}</span></div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-[.7rem]">{week.map(d => { const s = g.summaries.get(d); const ok = s && Number(s.completion_pct) >= min; const isT = d === t
        return <div key={d}><div className="muted mb-1.5 font-medium">{parse(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</div><div className="aspect-square rounded-full flex items-center justify-center" style={{ background: ok ? 'linear-gradient(145deg, rgb(var(--accent)), rgb(var(--accent2)))' : 'rgb(var(--ink) / .09)', boxShadow: isT ? '0 0 0 2px rgb(var(--accent)), 0 0 14px rgb(var(--accent) / .6)' : ok ? '0 4px 12px -4px rgb(var(--accent) / .8)' : 'none', color: 'rgb(var(--on-accent))' }}>{ok ? <Check size={14} strokeWidth={3} /> : ''}</div></div> })}</div></Glass>,
    quests: <Glass className="p-4 sm:p-5"><Title right={<Link className="btn !min-h-0 !py-1.5 !px-3 !text-[.8rem]" to={`/day/${t}`}>Results</Link>}>Daily quests</Title>
      {live ? <DayQuests date={t} /> : <Empty icon={<Swords />} title="No quests yet" hint="Add habits in Settings to start your first quest." />}</Glass>,
    achievements: <Glass className="p-5 h-full"><Title right={<Link className="text-sm font-semibold flex items-center" style={{ color: 'rgb(var(--accent))' }} to="/achievements">All<ChevronRight size={16} /></Link>}>Achievements</Title>
      {recent.length ? <div className="grid grid-cols-2 gap-2.5">{recent.map(a => <div key={a.id} className="glass-inner p-3 flex items-center gap-2.5 min-w-0"><span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'linear-gradient(135deg,#ffd60a,#ff9f0a)', color: '#1a1300' }}><Icon name={a.icon} size={18} /></span><span className="text-[.82rem] font-semibold leading-tight">{a.name}</span></div>)}</div>
        : <Empty icon={<Trophy />} title="No trophies yet" hint="Complete a quest to unlock First Steps." />}</Glass>,
    stats: <Glass className="p-5 h-full"><Title>At a glance</Title><div className="grid grid-cols-2 gap-2.5">
      {[[Dumbbell, 'Gym this month', month.gym, '#FF375F'], [Footprints, 'Avg steps / day', Math.round(last7.avgSteps), '#0A84FF'], [Zap, 'Total XP', g.stats.total_xp, '#FFD60A'], [ListChecks, 'Quests done', g.historyLoaded ? totalDone : null, '#30D158']]
        .map(([I, l, v, c]: any) => <div key={l} className="glass-inner p-3"><span className="ico" style={{ ['--c' as any]: c }}><I size={17} /></span><div className="text-[1.35rem] font-extrabold mt-2 leading-none">{v == null ? <span className="muted">…</span> : <Counter value={v} />}</div><div className="text-xs muted mt-1">{l}</div></div>)}</div></Glass>,
    heatmap: <Glass className="p-5"><Title>Activity</Title><Heatmap /></Glass>,
  }
  const move = (from: string, to: string) => { if (from === to) return; const l = [...layout]; const a = l.findIndex(x => x.id === from), b = l.findIndex(x => x.id === to); l.splice(b, 0, l.splice(a, 1)[0]); save(l) }
  const upd = (id: string, p: Partial<DashItem>) => save(layout.map(i => i.id === id ? { ...i, ...p } : i))
  return <div className="grid gap-4 stagger">
    <PageHeader eyebrow={parse(t).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} title={<>{greet},<br />{g.profile?.player_name}</>}
      sub={remaining > 0 ? `${remaining} quest${remaining === 1 ? '' : 's'} left today` : 'Every quest cleared. Nice work.'}
      right={<><button className="btn icon-btn" onClick={() => setEdit(!edit)} aria-pressed={edit} aria-label="Customize dashboard"><SlidersHorizontal size={18} /></button><Link to="/settings" className="btn icon-btn lg:hidden" aria-label="Settings"><Cog size={18} /></Link></>} />
    <div className={`grid grid-cols-[minmax(0,1fr)] ${GRID[cols]} ${compact ? 'gap-3' : 'gap-4'}`}>{layout.map(i => { if (i.hidden && !edit) return null
      return <div key={i.id} draggable={edit} onDragStart={() => setDrag(i.id)} onDragOver={e => edit && e.preventDefault()} onDrop={() => drag && move(drag, i.id)}
        className={`${SPAN[spanOf(i)]} ${i.hidden ? 'opacity-40' : ''} relative min-w-0 ${edit ? 'outline-dashed outline-2 outline-white/20 rounded-[var(--radius)]' : ''}`}>
        {edit && <div className="absolute -top-3 right-3 z-20 glass flex items-center gap-1 px-2.5 py-1" style={{ borderRadius: 999 }}><GripVertical size={14} className="cursor-grab" /><span className="text-xs font-semibold">{NAMES[i.id]}</span>
          <button className="p-1.5" aria-label={i.hidden ? 'Show section' : 'Hide section'} onClick={() => upd(i.id, { hidden: !i.hidden })}>{i.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</button>
          <button className="p-1.5" aria-label="Change width" onClick={() => { const n = spanOf(i) >= cols ? 1 : spanOf(i) + 1; upd(i.id, { span: n, wide: n > 1 }) }}><Maximize2 size={14} /></button></div>}
        {sections[i.id]}</div> })}</div>
    {edit && <button className="btn justify-self-start" onClick={() => save(DEFAULT)}>Reset layout</button>}
  </div>
}
