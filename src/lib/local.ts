import type { Entry, Habit, Summary, Level } from './types'
/** Mirrors the server's daily-score rules so the UI can update before the network answers. The server result replaces it. */
export function localSummary(date: string, dayEntries: Entry[], habits: Habit[], thr: { S: number; A: number; B: number; C: number }, prev?: Summary, xpDelta = 0): Summary {
  const rest = dayEntries.some(e => e.details?.rest_day === 'true')
  const el = habits.filter(h => (h.frequency?.type ?? 'daily') === 'daily' && (!h.archived_at || h.archived_at.slice(0, 10) > date) && !(rest && h.rest_exempt)
    && ((h.created_at || '').slice(0, 10) <= date || dayEntries.some(e => e.habit_id === h.id)))
  const ids = new Set(el.map(h => h.id)); const done = dayEntries.filter(e => e.completed && ids.has(e.habit_id)).length
  const pct = el.length ? Math.round((done * 10000) / el.length) / 100 : 0
  const rank = pct >= thr.S ? 'S' : pct >= thr.A ? 'A' : pct >= thr.B ? 'B' : pct >= thr.C ? 'C' : 'D'
  return { summary_date: date, completion_pct: pct, xp_earned: Math.max(0, (prev?.xp_earned ?? 0) + xpDelta), rank, quests_completed: done, quests_total: el.length, notes: prev?.notes ?? null }
}
export const levelForXp = (xp: number, levels: Level[]) => [...levels].reverse().find(l => l.xp_required <= xp)?.level ?? 1
