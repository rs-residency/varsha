import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Camera, Clock, Moon } from 'lucide-react'
import { useGame, type SaveItem } from '../context/GameContext'
import { Icon } from '../lib/icons'
import { Bar, Label, SignedImg } from './ui'
import { uploadImage } from '../lib/supabase'
import { isMeal } from '../lib/analytics'
import type { Habit, Entry, Category } from '../lib/types'

const PALETTE = ['#FF9F0A', '#FF375F', '#30D158', '#0A84FF', '#BF5AF2', '#64D2FF']
const colorFor = (h: Habit, cats: Category[]) => h.color || PALETTE[Math.max(0, cats.findIndex(c => c.id === h.category_id)) % PALETTE.length]
const timeOf = (iso: string | null) => iso ? new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''

function Photo({ value, onChange, uid, folder }: { value?: string; onChange: (p: string) => void; uid: string; folder: string }) {
  const { toast } = useGame(); const [busy, setBusy] = useState(false)
  return <div><Label>Photo</Label><div className="flex items-center gap-3">
    {value && <SignedImg path={value} className="w-16 h-16 rounded-2xl object-cover" alt="Attached" />}
    <label className="btn cursor-pointer"><Camera size={16} />{busy ? 'Uploading…' : value ? 'Replace' : 'Add photo'}
      <input type="file" accept="image/*" className="hidden" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; setBusy(true)
        try { onChange(await uploadImage(uid, folder, f)) } catch (x: any) { toast('error', x.message) } finally { setBusy(false) } }} /></label></div></div>
}
function Burst() {
  return <motion.div className="absolute inset-0 pointer-events-none z-0" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1 }}>
    {Array.from({ length: 14 }).map((_, i) => <motion.span key={i} className="absolute right-[34px] top-1/2 w-1.5 h-1.5 rounded-full" style={{ background: i % 3 ? 'rgb(var(--accent))' : 'rgb(var(--gold))' }} initial={{ x: 0, y: 0, scale: 1 }}
      animate={{ x: -Math.abs(Math.cos(i * .45)) * 150 - 10, y: Math.sin(i * .9) * 34, scale: 0 }} transition={{ duration: .75, ease: [.2, .8, .2, 1] }} />)}</motion.div>
}
const Tick = () => <svg className="tick" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7" pathLength={1} /></svg>
const Panel = ({ open, children }: { open: boolean; children: React.ReactNode }) => <AnimatePresence initial={false}>{open && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: .3, ease: [.2, .8, .2, 1] }} style={{ overflow: 'hidden' }}>
  <div className="px-3.5 pb-4 pt-1 grid gap-3.5 border-t border-[rgb(var(--border-rgb)/.12)]">{children}</div></motion.div>}</AnimatePresence>

export function QuestCard({ habit, date, readOnly }: { habit: Habit; date: string; readOnly?: boolean }) {
  const { entriesOn, saveEntry, categories, uid, settings } = useGame()
  const e = entriesOn(date).find(x => x.habit_id === habit.id)
  const meal = isMeal(habit, categories); const numeric = habit.tracking_type === 'numeric'; const duration = habit.tracking_type === 'duration'
  const [open, setOpen] = useState(false); const [pop, setPop] = useState(0)
  const [d, setD] = useState<any>(e?.details || {}); const [val, setVal] = useState<string>(e?.value != null ? String(e.value) : '')
  useEffect(() => { setD(e?.details || {}); setVal(e?.value != null ? String(e.value) : '') }, [e?.id, e?.completed, e?.value, date])
  const done = !!e?.completed; const target = habit.target_value ? Number(habit.target_value) : null; const color = colorFor(habit, categories)
  const shown = numeric ? Number(val || 0) : 0; const pct = numeric && target ? (shown / target) * 100 : 0; const anim = settings?.animations_enabled !== false
  const set = (k: string, v: any) => setD((x: any) => ({ ...x, [k]: v }))
  const toggle = () => {
    if (readOnly) return; if (numeric) return setOpen(true)
    if (!done && anim) setPop(p => p + 1)
    saveEntry(habit, date, { completed: !done, value: duration && val !== '' ? Number(val) : null, details: d })
  }
  const saveNumeric = () => { if (numeric && val !== '' && Number(val) >= (target ?? Infinity) && !done && anim) setPop(p => p + 1); setOpen(false); saveEntry(habit, date, { completed: true, value: val === '' ? null : Number(val), details: d }) }
  const sub = done ? <span className="flex items-center gap-1.5 min-w-0"><span className="font-semibold shrink-0" style={{ color: 'rgb(var(--accent))' }}>Completed</span>{e?.completed_at && <span className="flex items-center gap-1 muted shrink-0"><Clock size={11} />{timeOf(e.completed_at)}</span>}</span>
    : <span className="muted">{numeric && target ? `${shown.toLocaleString()} / ${target.toLocaleString()} steps` : 'Not completed'}</span>
  return <div className="qcard" data-done={done}>
    {pop > 0 && <Burst key={pop} />}
    <div className="flex items-center gap-3 p-3 relative z-[1]">
      <button className="flex items-center gap-3 flex-1 min-w-0 text-left rounded-2xl" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${habit.name} details`}>
        <span className="qicon" style={{ ['--c' as any]: color }}><Icon name={habit.icon} size={22} /></span>
        <span className="min-w-0 flex-1"><span className="flex items-center gap-2 min-w-0"><span className="font-semibold text-[1.02rem] leading-tight truncate">{habit.name}</span><span className="xp-pill shrink-0">+{done && e?.xp_snapshot ? e.xp_snapshot : habit.xp_reward} XP</span></span><span className="block text-[.8rem] mt-1 truncate">{sub}</span>
          {d.food && done && <span className="block text-[.78rem] muted truncate mt-0.5">{d.food}</span>}
          {numeric && target && <span className="block mt-2"><Bar pct={pct} /></span>}</span></button>
      <div className="relative shrink-0">{pop > 0 && <span key={pop} className="xp-float">+{habit.xp_reward} XP</span>}
        <button className="qcheck" data-done={done} data-pop={pop > 0} key={done ? 'd' : 'n'} onClick={toggle} disabled={readOnly && !numeric} aria-pressed={done} aria-label={done ? `Undo ${habit.name}` : numeric ? `Log ${habit.name}` : `Complete ${habit.name}`}>{done && <Tick />}</button></div>
    </div>
    <Panel open={open}>
      {numeric && <div><Label>{habit.name}{target ? ` · goal ${target.toLocaleString()}` : ''}</Label><input className="field text-lg font-semibold tnum" type="number" min={0} inputMode="numeric" value={val} onChange={x => setVal(x.target.value)} disabled={readOnly} placeholder="0" />
        {!readOnly && <div className="flex gap-2 mt-2 flex-wrap">{[1000, 2500, 5000].map(n => <button key={n} className="chip" onClick={() => setVal(String(shown + n))}>+{n.toLocaleString()}</button>)}{target && <button className="chip" onClick={() => setVal(String(target))}>Reach goal</button>}</div>}</div>}
      {duration && <div><Label>Duration (minutes)</Label><input className="field" type="number" min={0} inputMode="numeric" value={val} onChange={x => setVal(x.target.value)} disabled={readOnly} /></div>}
      {(meal || ['fruits', 'green-food'].includes(habit.key)) && <div><Label>{meal ? 'What did you eat?' : 'Which one?'}</Label><input className="field" value={d.food || ''} onChange={x => set('food', x.target.value)} disabled={readOnly} /></div>}
      {meal && <div><Label>Calories (optional)</Label><input className="field" type="number" min={0} inputMode="numeric" value={d.calories ?? ''} onChange={x => set('calories', x.target.value === '' ? null : Number(x.target.value))} disabled={readOnly} /></div>}
      {['fruits', 'green-food'].includes(habit.key) && <div><Label>Quantity</Label><input className="field" value={d.quantity || ''} onChange={x => set('quantity', x.target.value)} disabled={readOnly} /></div>}
      <div><Label>Notes</Label><textarea className="field" value={d.notes || ''} onChange={x => set('notes', x.target.value)} disabled={readOnly} /></div>
      {meal && !readOnly && <Photo value={d.photo_path} onChange={p => set('photo_path', p)} uid={uid} folder="meals" />}
      {meal && readOnly && d.photo_path && <SignedImg path={d.photo_path} className="w-24 h-24 rounded-2xl object-cover" />}
      {!readOnly && <div className="flex gap-2 justify-end">
        {done && <button className="btn" onClick={() => { setOpen(false); setVal(''); setD({}); saveEntry(habit, date, { completed: false, value: null, details: {} }) }}>{numeric ? 'Clear' : 'Undo'}</button>}
        <button className="btn btn-primary" disabled={numeric && val === ''} onClick={() => numeric ? saveNumeric() : (setOpen(false), saveEntry(habit, date, { completed: true, value: duration && val !== '' ? Number(val) : null, details: d }))}>{done ? 'Save changes' : numeric ? 'Save' : 'Complete quest'}</button></div>}
    </Panel></div>
}

const TYPES = ['Cardio', 'Strength Training', 'Both', 'Rest Day'] as const
export function WorkoutCard({ gym, cardio, strength, date, readOnly }: { gym: Habit; cardio?: Habit; strength?: Habit; date: string; readOnly?: boolean }) {
  const { entriesOn, saveEntries, uid, toast, categories, settings } = useGame()
  const es = entriesOn(date); const g = es.find(x => x.habit_id === gym.id)
  const [open, setOpen] = useState(false); const [pop, setPop] = useState(0)
  const [d, setD] = useState<any>(g?.details || {}); const [mins, setMins] = useState(g?.value != null ? String(g.value) : '')
  useEffect(() => { setD(g?.details || {}); setMins(g?.value != null ? String(g.value) : '') }, [g?.id, g?.completed, date])
  const rest = g?.details?.rest_day === 'true'; const done = !!g?.completed; const set = (k: string, v: any) => setD((x: any) => ({ ...x, [k]: v }))
  const xpTotal = gym.xp_reward + (cardio?.xp_reward ?? 0) + (strength?.xp_reward ?? 0); const color = colorFor(gym, categories)
  const save = (mode: 'go' | 'undo') => {
    const type = d.exercise_type as string | undefined; const value = mins === '' ? null : Number(mins); const items: SaveItem[] = []
    if (mode === 'undo') items.push({ habit: gym, date, completed: false, details: {} })
    else if (type === 'Rest Day') items.push({ habit: gym, date, completed: false, details: { exercise_type: 'Rest Day', rest_day: 'true', notes: d.notes } })
    else { if (!type) return toast('error', 'Choose an exercise type first'); items.push({ habit: gym, date, completed: true, value, details: { ...d, rest_day: 'false' } }) }
    const wantC = mode === 'go' && (type === 'Cardio' || type === 'Both'); const wantS = mode === 'go' && (type === 'Strength Training' || type === 'Both')
    for (const [h, want] of [[cardio, wantC], [strength, wantS]] as const) { if (!h) continue; const cur = es.find(x => x.habit_id === h.id); if (want || cur?.completed) items.push({ habit: h, date, completed: !!want, value, details: { exercise_type: type } }) }
    if (mode === 'go' && type !== 'Rest Day' && !done && settings?.animations_enabled !== false) setPop(p => p + 1)
    setOpen(false); saveEntries(items)
  }
  return <div className="qcard" data-done={done}>
    {pop > 0 && <Burst key={pop} />}
    <div className="flex items-center gap-3 p-3 relative z-[1]">
      <button className="flex items-center gap-3 flex-1 min-w-0 text-left rounded-2xl" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Workout details">
        <span className="qicon" style={{ ['--c' as any]: color }}>{rest ? <Moon size={22} /> : <Icon name={gym.icon} size={22} />}</span>
        <span className="min-w-0 flex-1"><span className="flex items-center gap-2 min-w-0"><span className="font-semibold text-[1.02rem] leading-tight truncate">{gym.name}</span><span className="xp-pill shrink-0">up to +{xpTotal} XP</span></span>
          <span className="block text-[.8rem] mt-1 truncate">{done ? <><span className="font-semibold" style={{ color: 'rgb(var(--accent))' }}>{g?.details?.exercise_type}</span><span className="muted">{g?.value ? ` · ${g.value} min` : ''}</span></> : rest ? <span className="muted">Rest day logged · recovery counts</span> : <span className="muted">Not completed</span>}</span></span></button>
      <div className="relative shrink-0">{pop > 0 && <span key={pop} className="xp-float">+{xpTotal} XP</span>}
        <button className="qcheck" data-done={done} data-pop={pop > 0} onClick={() => setOpen(!open)} aria-label={done ? 'Edit workout' : 'Log workout'} aria-expanded={open}>{done ? <Tick /> : <ChevronDown size={20} style={{ transform: open ? 'rotate(180deg)' : '', transition: 'transform .3s' }} />}</button></div>
    </div>
    <Panel open={open}>
      <div><Label>Exercise type</Label><div className="flex flex-wrap gap-2">{TYPES.map(t => <button key={t} className="chip" data-on={d.exercise_type === t} disabled={readOnly} onClick={() => set('exercise_type', t)}>{t}</button>)}</div></div>
      {d.exercise_type !== 'Rest Day' && <><div><Label>Workout duration (minutes)</Label><input className="field" type="number" min={0} inputMode="numeric" value={mins} onChange={e => setMins(e.target.value)} disabled={readOnly} /></div>
        <div><Label>Workout details and personal records</Label><textarea className="field" value={d.details || ''} onChange={e => set('details', e.target.value)} disabled={readOnly} /></div></>}
      <div><Label>Notes</Label><textarea className="field" value={d.notes || ''} onChange={e => set('notes', e.target.value)} disabled={readOnly} /></div>
      {!readOnly && d.exercise_type !== 'Rest Day' && <Photo value={d.photo_path} onChange={p => set('photo_path', p)} uid={uid} folder="workouts" />}
      {!readOnly && <div className="flex gap-2 justify-end">{(done || rest) && <button className="btn" onClick={() => save('undo')}>Undo</button>}
        <button className="btn btn-primary" onClick={() => save('go')}>{d.exercise_type === 'Rest Day' ? 'Log rest day' : done ? 'Save workout' : 'Complete workout'}</button></div>}
      <p className="text-xs muted">Gym, cardio and strength are one workout. Each XP reward is paid once per day, and a rest day removes fitness quests from today&apos;s score.</p>
    </Panel></div>
}

export function DayQuests({ date, readOnly }: { date: string; readOnly?: boolean }) {
  const { habits, categories, entries, entriesOn } = useGame()
  const day = entriesOn(date)
  const vis = habits.filter(h => !h.archived_at || day.some((e: Entry) => e.habit_id === h.id))
  const gym = vis.find(h => h.key === 'gym'); const cardio = vis.find(h => h.key === 'cardio'); const strength = vis.find(h => h.key === 'strength-training')
  const hidden = new Set(gym ? [cardio?.id, strength?.id] : [])
  const groups = [...categories, { id: '', name: 'Other', sort_order: 999 } as any].map(c => ({ c, hs: vis.filter(h => (h.category_id || '') === c.id && !hidden.has(h.id)) })).filter(g => g.hs.length)
  void entries
  return <div className="grid gap-5">{groups.map(({ c, hs }) => { const n = hs.filter(h => day.some(e => e.habit_id === h.id && e.completed)).length + (gym && hs.includes(gym) ? [cardio, strength].filter(x => x && day.some(e => e.habit_id === x.id && e.completed)).length : 0)
    return <section key={c.id || 'other'}><div className="flex items-center justify-between mb-2.5 px-1"><h3 className="eyebrow">{c.name}</h3><span className="text-xs font-semibold muted tnum">{n}/{hs.length + (gym && hs.includes(gym) ? (cardio ? 1 : 0) + (strength ? 1 : 0) : 0)}</span></div>
      <div className="grid gap-2.5">{hs.map(h => h.id === gym?.id ? <WorkoutCard key={h.id} gym={gym} cardio={cardio} strength={strength} date={date} readOnly={readOnly} /> : <QuestCard key={h.id} habit={h} date={date} readOnly={readOnly} />)}</div></section> })}</div>
}
