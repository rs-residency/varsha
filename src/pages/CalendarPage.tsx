import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, GitCompare } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { Glass, Modal, PageHeader } from '../components/ui'
import { monthStart, monthEnd, addDays, today, weekStart, parse, iso, fmtLong } from '../lib/dates'
import { Counter } from '../components/ui'
import { rankColor } from '../lib/analytics'

export default function CalendarPage() {
  const g = useGame(); const nav = useNavigate(); const [m, setM] = useState(monthStart(today())); const [cmp, setCmp] = useState(false); const [pick, setPick] = useState<string[]>([])
  const first = weekStart(m); const last = parse(m); last.setMonth(last.getMonth() + 1); last.setDate(0)
  const cells: string[] = []; for (let d = first; d <= iso(last) || cells.length % 7; d = addDays(d, 1)) cells.push(d)
  const shift = (n: number) => { const d = parse(m); d.setMonth(d.getMonth() + n); setM(iso(d)) }
  const click = (d: string) => { if (!cmp) return nav(`/day/${d}`); setPick(p => p.includes(d) ? p.filter(x => x !== d) : [...p.slice(-1), d]) }
  const t = today()
  const ms = (() => { const ds = Object.values(Object.fromEntries([...g.summaries].filter(([d]) => d >= m && d <= monthEnd(m)))) as any[]; const act = ds.filter(x => x.quests_completed > 0); return { xp: act.reduce((a, x) => a + x.xp_earned, 0), avg: act.length ? act.reduce((a, x) => a + Number(x.completion_pct), 0) / act.length : 0, days: act.length, perfect: act.filter(x => Number(x.completion_pct) >= 100).length } })()
  const stat = (d: string) => { const s = g.summaries.get(d); const es = g.entries.filter(e => e.entry_date === d && e.completed); const sh = g.habits.find(h => h.key.includes('steps'))
    return { pct: s ? Math.round(Number(s.completion_pct)) : 0, xp: s?.xp_earned ?? 0, rank: s?.rank ?? '-', quests: es.length, steps: Number(es.find(e => e.habit_id === sh?.id)?.value ?? 0) } }
  return <div className="grid gap-4 stagger"><PageHeader title="Calendar" sub="Tap a day for its full report" right={<button className="btn" aria-pressed={cmp} onClick={() => { setCmp(!cmp); setPick([]) }}><GitCompare size={15} />{cmp ? 'Done' : 'Compare'}</button>} />
    <Glass className="p-4 sm:p-5"><div className="relative z-10">
      <div className="flex items-center justify-between mb-3"><button className="btn !p-2.5" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
        <h2 className="text-lg font-semibold">{parse(m).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><button className="btn !p-2.5" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={18} /></button></div>
      {cmp && <p className="text-sm muted mb-2">Pick two days to compare ({pick.length}/2).</p>}
      <div className="grid grid-cols-7 gap-1.5 text-center text-xs muted mb-1.5">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d}>{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">{cells.map(d => { const s = g.summaries.get(d); const inM = d.slice(0, 7) === m.slice(0, 7); const fut = d > t; const sel = pick.includes(d); const has = !!s && s.quests_completed > 0; const rc = rankColor[s?.rank || 'D']
        return <button key={d} disabled={fut} onClick={() => click(d)} aria-label={`${fmtLong(d)}${s ? `, ${Math.round(s.completion_pct)} percent, ${s.xp_earned} XP` : ', no activity'}`}
          className="press aspect-square sm:aspect-[5/4] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[.95rem] font-semibold disabled:opacity-30"
          style={{ opacity: inM ? 1 : .42, background: has ? `color-mix(in srgb, ${rc} ${18 + Math.round(Number(s!.completion_pct) * .22)}%, transparent)` : 'rgb(var(--glass-rgb) / .07)', boxShadow: sel ? '0 0 0 2px rgb(var(--accent))' : d === t ? '0 0 0 2px rgb(var(--accent)), 0 0 16px rgb(var(--accent) / .55)' : has ? `inset 0 1px 0 rgb(255 255 255 / .2)` : 'none' }}>
          <span className="leading-none">{parse(d).getDate()}</span>
          {has ? <><span className="text-[.62rem] font-extrabold leading-none" style={{ color: rc }}>{s!.rank}</span><span className="hidden sm:block text-[.62rem] muted leading-none">{Math.round(s!.completion_pct)}% · {s!.xp_earned}xp</span></> : <span className="h-[.62rem]" />}</button> })}</div></div></Glass>
    <div className="grid grid-cols-3 gap-2.5">{[['Month XP', ms.xp, ''], ['Avg completion', Math.round(ms.avg), '%'], ['Active days', ms.days, '']].map(([l, v, suf]: any) => <Glass key={l} className="p-3.5 !rounded-[calc(var(--radius)*.75)] text-center"><div className="text-[1.4rem] font-extrabold leading-none"><Counter value={v} suffix={suf} /></div><div className="text-[.7rem] muted mt-1.5 font-medium">{l}</div></Glass>)}</div>
    <div className="flex justify-center gap-4 text-xs muted flex-wrap">{Object.entries(rankColor).map(([r, c]) => <span key={r} className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />{r} rank</span>)}</div>
    <Modal open={cmp && pick.length === 2} onClose={() => setPick([])} title="Compare days"><div className="grid grid-cols-3 gap-2 text-sm text-center">
      <div />{pick.slice().sort().map(d => <div key={d} className="font-semibold">{parse(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div>)}
      {([['Completion', (x: any) => `${x.pct}%`], ['Rank', (x: any) => x.rank], ['XP earned', (x: any) => x.xp], ['Quests done', (x: any) => x.quests], ['Steps', (x: any) => x.steps.toLocaleString()]] as const).map(([l, f]) => <>
        <div key={l} className="muted text-left">{l}</div>{pick.slice().sort().map(d => <div key={l + d} className="glass-inner py-2 font-bold">{f(stat(d))}</div>)}</>)}</div></Modal></div>
}
