import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useGame } from '../context/GameContext'
import { Label, Modal } from './ui'
import { today } from '../lib/dates'

export function QuestForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { habits, categories, uid, reload, toast } = useGame()
  const [f, setF] = useState<any>({ title: '', description: '', period: 'weekly', difficulty: 'normal', metric: 'habit_count', habit: '', target: 5, min_pct: 100, xp: 100, start: today(), end: today(), cats: [] as string[] })
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v }))
  const needsHabit = f.metric === 'habit_count' || f.metric === 'habit_sum'
  const save = async () => {
    if (!f.title.trim()) return toast('error', 'Give the quest a title')
    if (needsHabit && !f.habit) return toast('error', 'Choose which habit this quest counts')
    const rule: any = { metric: f.metric, target: Number(f.target) }; if (needsHabit) rule.habit = f.habit; if (f.metric === 'days_pct' || f.metric === 'streak_run') rule.min_pct = Number(f.min_pct)
    if (f.metric === 'category_days') { if (!f.cats.length) return toast('error', 'Choose at least one category'); rule.categories = f.cats }
    if (f.period === 'custom') { rule.start = f.start; rule.end = f.end }
    const { error } = await supabase.from('quests').insert({ user_id: uid, title: f.title.trim(), description: f.description || null, period: f.period, difficulty: f.difficulty, rule, xp_reward: Number(f.xp) })
    if (error) return toast('error', error.message)
    await supabase.rpc('sync_progress', { p_today: today() }); await reload(); onClose()
  }
  return <Modal open={open} onClose={onClose} title="Create a quest"><div className="grid gap-3">
    <div><Label>Title</Label><input className="field" value={f.title} onChange={e => set('title', e.target.value)} /></div>
    <div><Label>Description</Label><input className="field" value={f.description} onChange={e => set('description', e.target.value)} /></div>
    <div className="grid grid-cols-2 gap-3"><div><Label>Repeats</Label><select className="field" value={f.period} onChange={e => set('period', e.target.value)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="custom">Date range</option></select></div>
      <div><Label>Difficulty</Label><select className="field" value={f.difficulty} onChange={e => set('difficulty', e.target.value)}>{['easy', 'normal', 'hard', 'epic'].map(x => <option key={x}>{x}</option>)}</select></div></div>
    {f.period === 'custom' && <div className="grid grid-cols-2 gap-3"><div><Label>Start</Label><input type="date" className="field" value={f.start} onChange={e => set('start', e.target.value)} /></div><div><Label>Deadline</Label><input type="date" className="field" value={f.end} onChange={e => set('end', e.target.value)} /></div></div>}
    <div><Label>What counts</Label><select className="field" value={f.metric} onChange={e => set('metric', e.target.value)}><option value="habit_count">Days a habit is completed</option><option value="habit_sum">Total of a habit&apos;s value (steps, minutes)</option>
      <option value="days_pct">Days that reach a completion %</option><option value="total_count">Total quests completed</option><option value="category_days">Days a whole category is completed</option><option value="streak_run">Longest run of good days</option></select></div>
    {needsHabit && <div><Label>Habit</Label><select className="field" value={f.habit} onChange={e => set('habit', e.target.value)}><option value="">Choose…</option>{habits.filter(h => !h.archived_at).map(h => <option key={h.id} value={h.key}>{h.name}</option>)}</select></div>}
    {f.metric === 'category_days' && <div><Label>Categories that must be fully completed</Label><div className="flex flex-wrap gap-2">{categories.map(c => <button key={c.id} type="button" className="chip" data-on={f.cats.includes(c.name)} onClick={() => set('cats', f.cats.includes(c.name) ? f.cats.filter((x: string) => x !== c.name) : [...f.cats, c.name])}>{c.name}</button>)}</div></div>}
    {(f.metric === 'days_pct' || f.metric === 'streak_run') && <div><Label>Minimum daily completion %</Label><input type="number" className="field" min={1} max={100} value={f.min_pct} onChange={e => set('min_pct', e.target.value)} /></div>}
    <div className="grid grid-cols-2 gap-3"><div><Label>Target</Label><input type="number" className="field" min={1} value={f.target} onChange={e => set('target', e.target.value)} /></div><div><Label>XP reward</Label><input type="number" className="field" min={0} value={f.xp} onChange={e => set('xp', e.target.value)} /></div></div>
    <button className="btn btn-primary" onClick={save}>Create quest</button></div></Modal>
}
