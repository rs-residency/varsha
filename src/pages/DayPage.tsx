import { useState, useEffect } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, FileDown, Check, X, Footprints, Dumbbell, Flame, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { Glass, Title, Ring, Empty } from '../components/ui'
import { DayQuests } from '../components/QuestCards'
import { addDays, fmtLong, today } from '../lib/dates'
import { rankColor } from '../lib/analytics'
import { buildReport } from '../lib/reports'
import { supabase } from '../lib/supabase'

const MSG: Record<string, string> = { S: 'Flawless. This is the kind of day that builds a legend.', A: 'Excellent day. You showed up and it shows.', B: 'Solid work. A little more tomorrow and you hit the top tier.',
  C: 'Decent effort. Pick one quest to nail first tomorrow.', D: 'Rough day. Tomorrow is a fresh map, so start with the easiest quest.' }
const OK = /^\d{4}-\d{2}-\d{2}$/

export default function DayPage() {
  const { date: p } = useParams(); const g = useGame(); const date = p === 'today' ? today() : p || ''
  const [notes, setNotes] = useState(''); const [saved, setSaved] = useState(false)
  const sum = g.summaries.get(date); const prev = g.summaries.get(addDays(date, -1))
  useEffect(() => { setNotes(sum?.notes || ''); setSaved(false) }, [date, sum?.notes])
  if (!OK.test(date)) return <Navigate to="/" replace />
  const es = g.entries.filter(e => e.entry_date === date)
  const done = es.filter(e => e.completed)
  const hs = g.habits.filter(h => (!h.archived_at || es.some(e => e.habit_id === h.id))   )
  const rest = es.some(e => e.details?.rest_day === 'true')
  const elig = hs.filter(h => (h.frequency?.type ?? 'daily') === 'daily' && !(rest && h.rest_exempt))
  const steps = es.find(e => g.habits.find(h => h.id === e.habit_id)?.key.includes('steps'))
  const stepsH = g.habits.find(h => h.key.includes('steps'))
  const has = (k: string) => done.some(e => g.habits.find(h => h.id === e.habit_id)?.key === k)
  const gymE = es.find(e => g.habits.find(h => h.id === e.habit_id)?.key === 'gym')
  const tx = g.xpTx.filter(t => t.entry_date === date && t.amount !== 0)
  const best = [...done].sort((a, b) => b.xp_snapshot - a.xp_snapshot)[0]
  const unlockedToday = g.achievements.filter(a => g.unlocked.get(a.id)?.slice(0, 10) === date || (g.unlocked.get(a.id) && new Date(g.unlocked.get(a.id)!).toDateString() === new Date(date + 'T00:00').toDateString()))
  const pct = sum ? Number(sum.completion_pct) : 0; const rank = sum?.rank || '-'
  const dPct = prev ? pct - Number(prev.completion_pct) : null; const dXp = prev ? (sum?.xp_earned ?? 0) - prev.xp_earned : null
  const Delta = ({ v, unit }: { v: number | null; unit: string }) => v == null ? <span className="muted">no data yesterday</span> : <span className="flex items-center gap-1">{v > 0 ? <TrendingUp size={14} color="#30d158" /> : v < 0 ? <TrendingDown size={14} color="#ff453a" /> : <Minus size={14} />}{v > 0 ? '+' : ''}{Math.round(v)}{unit} vs yesterday</span>
  const saveNotes = async () => { const { error } = await supabase.from('daily_summaries').upsert({ user_id: g.uid, summary_date: date, notes }, { onConflict: 'user_id,summary_date' }); if (error) g.toast('error', error.message); else { setSaved(true); g.reload() } }
  const isToday = date === today()
  return <div className="grid gap-4 stagger">
    <div className="flex items-center justify-between gap-2"><Link className="btn !p-2.5" to={`/day/${addDays(date, -1)}`} aria-label="Previous day"><ChevronLeft size={18} /></Link>
      <h1 className="text-xl sm:text-2xl font-bold text-center">{fmtLong(date)}</h1>
      <Link className="btn !p-2.5" to={`/day/${addDays(date, 1)}`} aria-label="Next day" style={{ visibility: date >= today() ? 'hidden' : 'visible' }}><ChevronRight size={18} /></Link></div>
    <Glass className="p-6"><div className="relative z-10">
      <div className="flex items-center justify-between mb-4"><h2 className="text-lg font-semibold">{isToday ? 'Your daily adventure' : 'Daily results'}</h2>
        <button className="btn" onClick={() => buildReport('daily', date, { player: g.profile!.player_name, level: g.levelInfo.cur.level, title: g.levelInfo.title, sums: g.summaries, entries: g.entries, habits: g.habits, cats: g.categories, minPct: g.settings!.streak_min_pct })}><FileDown size={15} />PDF</button></div>
      {!sum && !es.length ? <Empty title="Nothing logged this day" hint="Complete a quest below to start this day's record." /> : <>
      <div className="flex flex-wrap items-center gap-6">
        <Ring pct={pct} size={132} stroke={12}><div><div className="text-3xl font-black">{Math.round(pct)}%</div><div className="text-xs muted">performance</div></div></Ring>
        <div className="grid gap-1 min-w-[10rem]"><div className="text-6xl font-black leading-none" style={{ color: rankColor[rank] }}>{rank}<span className="text-base font-semibold muted ml-2">rank</span></div>
          <div className="text-xl font-bold">+{sum?.xp_earned ?? 0} XP</div><div className="text-sm muted">Level {g.levelInfo.cur.level}, {g.levelInfo.next ? `${(g.levelInfo.next.xp_required - g.stats.total_xp).toLocaleString()} XP to level ${g.levelInfo.next.level}` : 'max level'}</div>
          <div className="text-sm flex items-center gap-1"><Flame size={14} color="#ff9f0a" />{g.stats.current_streak}-day streak</div></div></div>
      <p className="mt-4 font-medium">{MSG[rank] || ''}</p>
      <div className="mt-2 text-sm grid gap-0.5"><Delta v={dPct} unit="%" /><Delta v={dXp} unit=" XP" /></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
        <div className="glass-inner p-3"><Footprints size={15} className="muted" /><div className="font-bold mt-1">{steps?.value != null ? Number(steps.value).toLocaleString() : 0}{stepsH?.target_value ? ` / ${Number(stepsH.target_value).toLocaleString()}` : ''}</div><div className="text-xs muted">Steps</div></div>
        <div className="glass-inner p-3"><Dumbbell size={15} className="muted" /><div className="font-bold mt-1">{rest ? 'Rest day' : gymE?.completed ? 'Yes' : 'No'}</div><div className="text-xs muted">Gym{gymE?.details?.exercise_type && !rest ? ` · ${gymE.details.exercise_type}` : ''}</div></div>
        <div className="glass-inner p-3"><div className="font-bold">{has('fruits') ? 'Yes' : 'No'}</div><div className="text-xs muted">Fruits</div></div>
        <div className="glass-inner p-3"><div className="font-bold">{has('green-food') ? 'Yes' : 'No'}</div><div className="text-xs muted">Green food</div></div></div>
      <h3 className="font-semibold mt-5 mb-2">Quests ({done.length}/{elig.length})</h3>
      <ul className="grid sm:grid-cols-2 gap-1.5">{hs.map(h => { const e = es.find(x => x.habit_id === h.id); const skipped = rest && h.rest_exempt
        return <li key={h.id} className="flex items-center gap-2 text-sm">{e?.completed ? <Check size={16} color="#30d158" /> : skipped ? <Minus size={16} className="muted" /> : <X size={16} color="#ff453a" />}<span className={e?.completed ? '' : 'muted'}>{e?.habit_name_snapshot ?? h.name}{skipped ? ' (rest day)' : ''}</span></li> })}</ul>
      {best && <p className="text-sm mt-4"><b>Top quest:</b> {best.habit_name_snapshot} (+{best.xp_snapshot} XP)</p>}
      {elig.filter(h => !done.some(e => e.habit_id === h.id)).length > 0 && <p className="text-sm mt-1 muted"><b>Missed:</b> {elig.filter(h => !done.some(e => e.habit_id === h.id)).map(h => h.name).join(', ')}</p>}
      {tx.length > 0 && <><h3 className="font-semibold mt-5 mb-2">XP breakdown</h3><ul className="text-sm grid gap-1">{tx.map(t => <li key={t.id} className="flex justify-between"><span>{t.reason}</span><b style={{ color: t.amount > 0 ? '#30d158' : '#ff453a' }}>{t.amount > 0 ? '+' : ''}{t.amount}</b></li>)}</ul></>}
      {unlockedToday.length > 0 && <><h3 className="font-semibold mt-5 mb-2">Achievements this day</h3><div className="flex flex-wrap gap-2">{unlockedToday.map(a => <span key={a.id} className="chip" data-on="true">{a.name}</span>)}</div></>}</>}
      <h3 className="font-semibold mt-5 mb-2">Personal notes</h3><textarea className="field" value={notes} onChange={e => { setNotes(e.target.value); setSaved(false) }} placeholder="How did the day go?" />
      <div className="flex justify-end mt-2 items-center gap-3">{saved && <span className="text-sm muted">Saved</span>}<button className="btn" onClick={saveNotes}>Save notes</button></div>
    </div></Glass>
    <Glass className="p-5"><div className="relative z-10"><Title>{isToday ? 'Today' : 'Edit this day'}&apos;s quests</Title>
      {!isToday && <p className="text-sm muted mb-3">Editing a past day recalculates its XP. Earlier XP is reversed and re-awarded by the same one-time rules, never duplicated.</p>}<DayQuests date={date} /></div></Glass>
  </div>
}
