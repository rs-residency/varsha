import { jsPDF } from 'jspdf'
import type { Habit, Entry, Summary, Category } from './types'
import { rangeStats } from './analytics'
import { addDays, fmtLong, fmtShort, monthEnd, monthStart, weekStart } from './dates'

export type ReportKind = 'daily' | 'weekly' | 'monthly' | 'yearly'
interface Ctx { player: string; level: number; title: string; sums: Map<string, Summary>; entries: Entry[]; habits: Habit[]; cats: Category[]; minPct: number }

export function periodFor(kind: ReportKind, anchor: string) {
  if (kind === 'daily') return { from: anchor, to: anchor, label: fmtLong(anchor) }
  if (kind === 'weekly') { const f = weekStart(anchor); return { from: f, to: addDays(f, 6), label: `Week of ${fmtShort(f)}` } }
  if (kind === 'monthly') return { from: monthStart(anchor), to: monthEnd(anchor), label: new Date(anchor + 'T00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) }
  const y = anchor.slice(0, 4); return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Year ${y}` }
}

export function buildReport(kind: ReportKind, anchor: string, c: Ctx) {
  const p = periodFor(kind, anchor); const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  let y = 64; const L = 48
  const line = (t: string, size = 11, bold = false, gap = 18) => { if (y > 780) { doc.addPage(); y = 64 } doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.text(t, L, y); y += gap }
  line('LIFEQUEST', 11, true, 16); line(`${kind[0].toUpperCase() + kind.slice(1)} report: ${p.label}`, 20, true, 28)
  line(`${c.player}  |  Level ${c.level} ${c.title}`, 11, false, 26)
  const s = rangeStats(p.from, p.to, c.sums, c.entries, c.habits, c.cats, c.minPct)
  if (kind === 'daily') {
    const sm = c.sums.get(p.from)
    line(`Daily performance: ${sm ? Math.round(sm.completion_pct) : 0}%   Rank: ${sm?.rank ?? '-'}   XP earned: ${sm?.xp_earned ?? 0}`, 13, true, 24)
    line('Quests', 13, true, 20)
    const map = new Map(c.entries.filter(e => e.entry_date === p.from && !e.deleted_at).map(e => [e.habit_id, e]))
    c.habits.filter(h => !h.archived_at || map.has(h.id)).forEach(h => {
      const e = map.get(h.id); const v = e?.value != null ? `  (${Number(e.value).toLocaleString()}${h.target_value ? ` / ${Number(h.target_value).toLocaleString()}` : ''})` : ''
      line(`${e?.completed ? '[x]' : '[ ]'}  ${e?.habit_name_snapshot ?? h.name}${v}${e?.details?.food ? '  - ' + e.details.food : ''}`, 11, false, 16)
    })
    if (sm?.notes) { y += 8; line('Notes', 13, true, 18); doc.splitTextToSize(sm.notes, 500).forEach((t: string) => line(t, 11, false, 15)) }
  } else {
    line(`Active days: ${s.activeDays} / ${s.days}     Total XP: ${s.xp.toLocaleString()}     Average completion: ${s.avgPct.toFixed(1)}%`, 12, true, 22)
    line(`Consistency (days at or above streak threshold): ${s.consistency.toFixed(1)}%`, 11)
    line(`Gym sessions: ${s.gym}   Cardio: ${s.cardio}   Strength: ${s.strength}`, 11)
    line(`Total steps: ${Math.round(s.steps).toLocaleString()}   Average steps: ${Math.round(s.avgSteps).toLocaleString()}`, 11)
    line(`Fruit quests: ${s.fruit}   Green food quests: ${s.green}   Meal completion: ${s.mealPct.toFixed(1)}%`, 11)
    line(`Quests completed: ${s.completedQuests}`, 11)
    line(`Ranks - S: ${s.ranks.S}  A: ${s.ranks.A}  B: ${s.ranks.B}  C: ${s.ranks.C}  D: ${s.ranks.D}`, 11, false, 24)
    if (s.best) line(`Best day: ${fmtShort(s.best.summary_date)} (${Math.round(s.best.completion_pct)}%, ${s.best.xp_earned} XP)`, 11)
    if (s.worst) line(`Lowest day: ${fmtShort(s.worst.summary_date)} (${Math.round(s.worst.completion_pct)}%)`, 11, false, 24)
    if (kind !== 'yearly') {
      line('Day by day', 13, true, 20)
      for (let d = p.from; d <= p.to; d = addDays(d, 1)) { const sm = c.sums.get(d); if (sm) line(`${d}   ${String(Math.round(sm.completion_pct)).padStart(3)}%   ${sm.rank ?? '-'}   ${sm.xp_earned} XP`, 10, false, 14) }
    }
  }
  doc.save(`lifequest-${kind}-${p.from}.pdf`)
}
