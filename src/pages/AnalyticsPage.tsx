import { useMemo, useState } from 'react'
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area, RadialBarChart, RadialBar, PolarAngleAxis } from 'recharts'
import { useGame } from '../context/GameContext'
import { Glass, Title, Ring, Empty, PageHeader, Segmented, PageSkeleton } from '../components/ui'
import { Heatmap } from '../components/Heatmap'
import { StreaksCard } from '../components/StreaksCard'
import { rangeStats, monthlyLevels, rankColor, monthBounds, type RangeStats } from '../lib/analytics'
import { addDays, today, weekStart, range, fmtShort, MONTHS } from '../lib/dates'
import { buildReport, type ReportKind } from '../lib/reports'
import { FileDown } from 'lucide-react'

const accent = () => `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().replace(/ /g, ',')})`
const tip = { contentStyle: { background: 'rgba(20,24,40,.85)', border: '1px solid rgba(255,255,255,.2)', borderRadius: 14, color: '#fff', backdropFilter: 'blur(10px)' }, labelStyle: { color: '#fff' } }
const axis = { stroke: 'currentColor', tick: { fill: 'currentColor', fontSize: 11, opacity: .65 }, tickLine: false, axisLine: false } as const
const Stat = ({ l, v, sub }: { l: string; v: string | number; sub?: string }) => <div className="glass-inner p-3"><div className="text-xl font-bold">{v}</div><div className="text-xs muted">{l}</div>{sub && <div className="text-xs muted">{sub}</div>}</div>

function StatGrid({ s }: { s: RangeStats }) {
  return <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
    <Stat l="Total XP" v={s.xp.toLocaleString()} /><Stat l="Avg completion" v={`${s.avgPct.toFixed(0)}%`} /><Stat l="Active days" v={`${s.activeDays}/${s.days}`} /><Stat l="Quests completed" v={s.completedQuests} />
    <Stat l="Gym sessions" v={s.gym} sub={`${s.cardio} cardio · ${s.strength} strength`} /><Stat l="Total steps" v={Math.round(s.steps).toLocaleString()} sub={`avg ${Math.round(s.avgSteps).toLocaleString()}`} />
    <Stat l="Fruit quests" v={s.fruit} /><Stat l="Green food quests" v={s.green} />
    {s.best && <Stat l="Best day" v={fmtShort(s.best.summary_date)} sub={`${Math.round(s.best.completion_pct)}%`} />}{s.worst && <Stat l="Lowest day" v={fmtShort(s.worst.summary_date)} sub={`${Math.round(s.worst.completion_pct)}%`} />}</div>
}
const Dial = ({ pct, label }: { pct: number; label: string }) => <div className="text-center"><Ring pct={pct} size={96} stroke={9}><b>{Math.round(pct)}%</b></Ring><div className="text-xs muted mt-1">{label}</div></div>

export default function AnalyticsPage() {
  const g = useGame(); const [tab, setTab] = useState<ReportKind>('weekly'); const t = today(); const min = g.settings!.streak_min_pct
  const [year, setYear] = useState(new Date().getFullYear()); const [mo, setMo] = useState(new Date().getMonth()); const [myear, setMyear] = useState(new Date().getFullYear())
  const st = (f: string, to: string) => rangeStats(f, to, g.summaries, g.entries, g.habits, g.categories, min)
  const A = accent()
  const view = useMemo(() => {
    if (tab === 'daily') { const f = addDays(t, -29); return { stats: st(f, t), from: f, to: t } }
    if (tab === 'weekly') { const f = weekStart(t); return { stats: st(f, addDays(f, 6)), from: f, to: addDays(f, 6) } }
    if (tab === 'monthly') { const b = monthBounds(myear, mo); return { stats: st(b.from, b.to), from: b.from, to: b.to } }
    return { stats: st(`${year}-01-01`, `${year}-12-31`), from: `${year}-01-01`, to: `${year}-12-31` }
  }, [tab, g.summaries, g.entries, year, mo, myear]) // eslint-disable-line
  const s = view.stats
  const daily = range(view.from, view.to > t ? t : view.to).map(d => { const x = g.summaries.get(d); return { d: fmtShort(d), pct: x ? Math.round(Number(x.completion_pct)) : 0, xp: x?.xp_earned ?? 0 } })
  const weeks = Array.from({ length: 12 }, (_, i) => { const f = addDays(weekStart(t), -7 * (11 - i)); const x = st(f, addDays(f, 6)); return { w: fmtShort(f), xp: x.xp, pct: Math.round(x.avgPct), gym: x.gym } })
  const prevM = (() => { const d = new Date(myear, mo - 1, 1); return monthBounds(d.getFullYear(), d.getMonth()) })()
  const cmp = (() => { if (tab !== 'monthly') return []; const b = monthBounds(myear, mo); const n = Math.max(range(b.from, b.to).length, range(prevM.from, prevM.to).length); let a = 0, c = 0
    return Array.from({ length: n }, (_, i) => { const x = g.summaries.get(addDays(b.from, i)); const y = g.summaries.get(addDays(prevM.from, i)); if (addDays(b.from, i) <= b.to) a += x?.xp_earned ?? 0; if (addDays(prevM.from, i) <= prevM.to) c += y?.xp_earned ?? 0; return { day: i + 1, current: a, previous: c } }) })()
  const yearly = useMemo(() => Array.from({ length: 12 }, (_, i) => { const b = monthBounds(year, i); const x = st(b.from, b.to); return { m: MONTHS[i], xp: x.xp, pct: Math.round(x.avgPct), gym: x.gym, steps: Math.round(x.steps) } }), [year, g.summaries, g.entries]) // eslint-disable-line
  const lv = monthlyLevels(year, g.xpTx, g.levels)
  const hasData = g.entries.length > 0
  const years = Array.from(new Set([new Date().getFullYear(), ...g.entries.map(e => Number(e.entry_date.slice(0, 4)))])).sort((a, b) => b - a)
  return <div className="grid gap-4 stagger"><PageHeader title="Statistics" sub="Your real history, charted" right={<button className="btn icon-btn" aria-label="Download PDF report" onClick={() => buildReport(tab, tab === 'yearly' ? `${year}-06-01` : tab === 'monthly' ? view.from : t, { player: g.profile!.player_name, level: g.levelInfo.cur.level, title: g.levelInfo.title, sums: g.summaries, entries: g.entries, habits: g.habits, cats: g.categories, minPct: min })}><FileDown size={18} /></button>} />
    <Segmented id="a" label="Period" value={tab} onChange={setTab} options={[{ v: 'daily', label: '30 days' }, { v: 'weekly', label: 'Week' }, { v: 'monthly', label: 'Month' }, { v: 'yearly', label: 'Year' }]} />
    {(tab === 'monthly' || tab === 'yearly') && <div className="flex gap-2">{tab === 'monthly' && <select className="field" value={mo} onChange={e => setMo(+e.target.value)} aria-label="Month">{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>}
      <select className="field" value={tab === 'monthly' ? myear : year} onChange={e => tab === 'monthly' ? setMyear(+e.target.value) : setYear(+e.target.value)} aria-label="Year">{years.map(y => <option key={y}>{y}</option>)}</select></div>}
    {!g.historyLoaded && !hasData ? <PageSkeleton /> : !hasData ? <Glass className="p-5"><Empty title="No data yet" hint="Complete a few quests and your statistics will appear here." /></Glass> : <>
      <Glass className="p-5"><div className="relative z-10"><StatGrid s={s} /></div></Glass>
      <StreaksCard />
      <Glass className="p-5"><div className="relative z-10"><Title>Consistency</Title><div className="flex flex-wrap gap-6 justify-around"><Dial pct={s.consistency} label="Consistency" /><Dial pct={s.avgPct} label="Avg completion" /><Dial pct={s.mealPct} label="Meals completed" />
        <div className="flex gap-3 items-end">{(['S', 'A', 'B', 'C', 'D'] as const).map(r => <div key={r} className="text-center"><div className="text-2xl font-black" style={{ color: rankColor[r] }}>{s.ranks[r]}</div><div className="text-xs muted">{r} rank</div></div>)}</div></div></div></Glass>
      {(tab === 'daily' || tab === 'monthly') && <Glass className="p-5"><div className="relative z-10"><Title>Daily completion and XP</Title><div style={{ height: 240 }}><ResponsiveContainer><AreaChart data={daily}><defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={A} stopOpacity={.5} /><stop offset="1" stopColor={A} stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke="currentColor" strokeOpacity={.08} vertical={false} /><XAxis dataKey="d" {...axis} interval="preserveStartEnd" /><YAxis yAxisId="l" {...axis} domain={[0, 100]} width={30} /><YAxis yAxisId="r" orientation="right" {...axis} width={34} /><Tooltip {...tip} />
        <Area yAxisId="l" dataKey="pct" name="Completion %" stroke={A} fill="url(#ga)" strokeWidth={2} /><Line yAxisId="r" dataKey="xp" name="XP" stroke="#ffd60a" dot={false} strokeWidth={2} /></AreaChart></ResponsiveContainer></div></div></Glass>}
      {tab === 'weekly' && <Glass className="p-5"><div className="relative z-10"><Title>Last 12 weeks</Title><div style={{ height: 240 }}><ResponsiveContainer><BarChart data={weeks}><CartesianGrid stroke="currentColor" strokeOpacity={.08} vertical={false} /><XAxis dataKey="w" {...axis} /><YAxis {...axis} width={34} /><Tooltip {...tip} /><Bar dataKey="xp" name="XP" fill={A} radius={[8, 8, 0, 0]} /><Bar dataKey="gym" name="Gym sessions" fill="#ff9f0a" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div></div></Glass>}
      {tab === 'monthly' && <Glass className="p-5"><div className="relative z-10"><Title>Cumulative XP: this month vs previous</Title><div style={{ height: 240 }}><ResponsiveContainer><LineChart data={cmp}><CartesianGrid stroke="currentColor" strokeOpacity={.08} vertical={false} /><XAxis dataKey="day" {...axis} /><YAxis {...axis} width={40} /><Tooltip {...tip} />
        <Line dataKey="current" name="This month" stroke={A} strokeWidth={2.5} dot={false} /><Line dataKey="previous" name="Previous month" stroke="#8e8e93" strokeDasharray="5 4" dot={false} /></LineChart></ResponsiveContainer></div></div></Glass>}
      {tab === 'yearly' && <>
        <Glass className="p-5"><div className="relative z-10"><Title>Monthly performance</Title><div style={{ height: 240 }}><ResponsiveContainer><BarChart data={yearly}><CartesianGrid stroke="currentColor" strokeOpacity={.08} vertical={false} /><XAxis dataKey="m" {...axis} /><YAxis {...axis} width={40} /><Tooltip {...tip} /><Bar dataKey="xp" name="XP" fill={A} radius={[8, 8, 0, 0]} /><Bar dataKey="gym" name="Gym sessions" fill="#ff9f0a" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div></div></Glass>
        <Glass className="p-5"><div className="relative z-10"><Title>Level progression</Title><div style={{ height: 220 }}><ResponsiveContainer><LineChart data={lv}><CartesianGrid stroke="currentColor" strokeOpacity={.08} vertical={false} /><XAxis dataKey="m" {...axis} /><YAxis {...axis} width={30} allowDecimals={false} /><Tooltip {...tip} /><Line type="stepAfter" dataKey="level" name="Level" stroke="#bf5af2" strokeWidth={2.5} /></LineChart></ResponsiveContainer></div></div></Glass>
        <Glass className="p-5"><div className="relative z-10"><Title>Achievement milestones</Title>{g.achievements.filter(a => g.unlocked.get(a.id)?.startsWith(String(year))).length ? <ul className="grid sm:grid-cols-2 gap-1.5 text-sm">{g.achievements.filter(a => g.unlocked.get(a.id)?.startsWith(String(year))).map(a => <li key={a.id} className="flex justify-between"><span>{a.name}</span><span className="muted">{new Date(g.unlocked.get(a.id)!).toLocaleDateString()}</span></li>)}</ul> : <p className="muted text-sm">No achievements unlocked in {year}.</p>}</div></Glass></>}
      <Glass className="p-5"><div className="relative z-10"><Title>Activity heatmap</Title><Heatmap weeks={tab === 'yearly' ? 52 : 26} /></div></Glass></>}
  </div>
}
