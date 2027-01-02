import { useMemo } from 'react'
import { Flame } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import { useGame } from '../context/GameContext'
import { Glass, Title } from './ui'
import { Icon } from '../lib/icons'
import { addDays, today, weekStart, monthStart, monthEnd, range, MONTHS, parse } from '../lib/dates'

const GOOD_DAYS_PER_WEEK = 5
function runs(dates: Set<string>) {
  const t = today(); let cur = 0; let d = dates.has(t) ? t : addDays(t, -1)
  while (dates.has(d)) { cur++; d = addDays(d, -1) }
  let best = 0, run = 0, prev = ''
  for (const x of [...dates].sort()) { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x }
  return { cur, best }
}
export function StreaksCard() {
  const g = useGame(); const min = g.settings!.streak_min_pct; const t = today()
  const habitRuns = useMemo(() => g.habits.filter(h => !h.archived_at).map(h => ({ h, ...runs(new Set(g.entries.filter(e => e.habit_id === h.id && e.completed).map(e => e.entry_date))) }))
    .sort((a, b) => b.cur - a.cur || b.best - a.best), [g.habits, g.entries])
  const weekly = useMemo(() => {
    const good = (ws: string) => range(ws, addDays(ws, 6)).filter(d => Number(g.summaries.get(d)?.completion_pct ?? 0) >= min).length >= GOOD_DAYS_PER_WEEK
    let ws = weekStart(t); if (!good(ws)) ws = addDays(ws, -7)
    let cur = 0; while (good(ws) && cur < 520) { cur++; ws = addDays(ws, -7) }
    const all = [...new Set([...g.summaries.keys()].map(weekStart))].sort(); let best = 0, run = 0, prev = ''
    for (const w of all) { if (!good(w)) { run = 0; prev = ''; continue } run = prev && addDays(prev, 7) === w ? run + 1 : 1; best = Math.max(best, run); prev = w }
    return { cur, best }
  }, [g.summaries, min, t])
  const monthly = useMemo(() => Array.from({ length: 6 }, (_, i) => { const d = parse(monthStart(t)); d.setMonth(d.getMonth() - (5 - i)); const f = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
    const to = monthEnd(f) > t ? t : monthEnd(f); const days = range(f, to); const ok = days.filter(x => Number(g.summaries.get(x)?.completion_pct ?? 0) >= min).length
    return { m: MONTHS[d.getMonth()], pct: days.length ? Math.round((ok / days.length) * 100) : 0 } }), [g.summaries, min, t])
  return <Glass className="p-5"><div className="relative z-10"><Title>Streaks and consistency</Title>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
      {[['Overall streak', `${g.stats.current_streak} days`], ['Longest streak', `${g.stats.longest_streak} days`], ['Weekly streak', `${weekly.cur} wk`], ['Best weekly', `${weekly.best} wk`]].map(([l, v]) =>
        <div key={l} className="glass-inner p-3"><div className="flex items-center gap-1.5 text-xl font-bold"><Flame size={16} color="#ff9f0a" />{v}</div><div className="text-xs muted">{l}</div></div>)}</div>
    <p className="text-xs muted mb-3">A day counts at {min}%+ completion. A week counts with {GOOD_DAYS_PER_WEEK}+ good days.</p>
    <div className="grid sm:grid-cols-2 gap-5"><div><div className="text-sm font-semibold mb-2">Habit streaks</div><ul className="grid gap-1.5 max-h-64 overflow-auto pr-1">{habitRuns.map(({ h, cur, best }) =>
      <li key={h.id} className="flex items-center gap-2 text-sm"><Icon name={h.icon} size={15} /><span className="flex-1 truncate">{h.name}</span><span className="font-bold">{cur}d</span><span className="muted text-xs w-16 text-right">best {best}d</span></li>)}</ul></div>
      <div><div className="text-sm font-semibold mb-2">Monthly consistency</div><div style={{ height: 170 }}><ResponsiveContainer><BarChart data={monthly}><XAxis dataKey="m" stroke="currentColor" tick={{ fill: 'currentColor', fontSize: 11, opacity: .65 }} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} width={28} stroke="currentColor" tick={{ fill: 'currentColor', fontSize: 11, opacity: .65 }} tickLine={false} axisLine={false} /><Tooltip formatter={(v: any) => `${v}% of days`} contentStyle={{ background: 'rgba(20,24,40,.85)', border: '1px solid rgba(255,255,255,.2)', borderRadius: 14, color: '#fff' }} />
        <Bar dataKey="pct" fill="rgb(var(--accent))" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div></div></div></div></Glass>
}
