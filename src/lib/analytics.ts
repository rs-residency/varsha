import type { Habit, Entry, Summary, Category, XpTx, Level } from './types'
import { range, MONTHS, parse } from './dates'

export const MEAL_KEYS = ['breakfast', 'mid-day-snack', 'lunch', 'evening-snack', 'dinner']
export const isMeal = (h: Habit, cats: Category[]) => MEAL_KEYS.includes(h.key) || cats.find(c => c.id === h.category_id)?.name === 'Meals'
export const rankColor: Record<string, string> = { S: '#ffd60a', A: '#30d158', B: '#0a84ff', C: '#ff9f0a', D: '#ff453a' }

export interface RangeStats { days: number; activeDays: number; xp: number; avgPct: number; best?: Summary; worst?: Summary; gym: number; cardio: number; strength: number
  steps: number; avgSteps: number; fruit: number; green: number; mealPct: number; completedQuests: number; consistency: number; ranks: Record<string, number> }

export function rangeStats(from: string, to: string, sums: Map<string, Summary>, entries: Entry[], habits: Habit[], cats: Category[], minPct: number): RangeStats {
  const days = range(from, to).length
  const inRange = entries.filter(e => e.entry_date >= from && e.entry_date <= to && !e.deleted_at)
  const done = inRange.filter(e => e.completed)
  const byKey = (k: string) => { const ids = new Set(habits.filter(h => h.key === k).map(h => h.id)); return done.filter(e => ids.has(e.habit_id)) }
  const stepsH = habits.find(h => h.tracking_type === 'numeric' && h.key.includes('steps'))
  const stepEntries = stepsH ? inRange.filter(e => e.habit_id === stepsH.id && e.value != null) : []
  const steps = stepEntries.reduce((a, e) => a + Number(e.value), 0)
  const ss = range(from, to).map(d => sums.get(d)).filter((s): s is Summary => !!s && (s.quests_completed > 0 || s.completion_pct > 0))
  const mealIds = new Set(habits.filter(h => isMeal(h, cats)).map(h => h.id))
  const mealsDone = done.filter(e => mealIds.has(e.habit_id)).length
  const ranks: Record<string, number> = { S: 0, A: 0, B: 0, C: 0, D: 0 }; ss.forEach(s => { if (s.rank) ranks[s.rank]++ })
  return {
    days, activeDays: ss.length, xp: ss.reduce((a, s) => a + s.xp_earned, 0),
    avgPct: ss.length ? ss.reduce((a, s) => a + Number(s.completion_pct), 0) / ss.length : 0,
    best: ss.length ? [...ss].sort((a, b) => b.completion_pct - a.completion_pct || b.xp_earned - a.xp_earned)[0] : undefined,
    worst: ss.length ? [...ss].sort((a, b) => a.completion_pct - b.completion_pct)[0] : undefined,
    gym: byKey('gym').length, cardio: byKey('cardio').length, strength: byKey('strength-training').length,
    steps, avgSteps: stepEntries.length ? steps / stepEntries.length : 0, fruit: byKey('fruits').length, green: byKey('green-food').length,
    mealPct: ss.length && mealIds.size ? Math.min(100, (mealsDone / (mealIds.size * ss.length)) * 100) : 0,
    completedQuests: done.length, consistency: ss.length ? (ss.filter(s => s.completion_pct >= minPct).length / days) * 100 : 0, ranks,
  }
}

/** Running level at the end of each month of `year`, from the real XP ledger. */
export function monthlyLevels(year: number, tx: XpTx[], levels: Level[]) {
  return MONTHS.map((m, i) => {
    const end = new Date(year, i + 1, 1).getTime()
    const total = tx.filter(t => new Date(t.created_at).getTime() < end).reduce((a, t) => a + t.amount, 0)
    const gained = tx.filter(t => { const d = new Date(t.created_at); return d.getFullYear() === year && d.getMonth() === i }).reduce((a, t) => a + t.amount, 0)
    const lvl = [...levels].reverse().find(l => l.xp_required <= total)?.level ?? 1
    return { month: m, xp: gained, total, level: lvl }
  })
}
export const monthBounds = (y: number, m: number) => ({ from: `${y}-${String(m + 1).padStart(2, '0')}-01`, to: `${y}-${String(m + 1).padStart(2, '0')}-${String(new Date(y, m + 1, 0).getDate()).padStart(2, '0')}` })
export const dow = (d: string) => parse(d).getDay()
