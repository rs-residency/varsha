import { useMemo } from 'react'
import { useGame } from '../context/GameContext'
import { addDays, today, weekStart, fmtShort } from '../lib/dates'

const level = (p: number | undefined) => p == null ? 0 : p >= 100 ? 4 : p >= 85 ? 3 : p >= 50 ? 2 : p > 0 ? 1 : 0
const LABELS = ['No activity', 'Incomplete day', 'Average day', 'Excellent day', 'Perfect day']
export function Heatmap({ weeks = 26 }: { weeks?: number }) {
  const { summaries } = useGame()
  const cells = useMemo(() => { const start = addDays(weekStart(today()), -7 * (weeks - 1)); return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d))) }, [weeks])
  const t = today()
  return <div><div className="grid gap-[3px]" style={{ gridAutoFlow: 'column', gridTemplateRows: 'repeat(7, auto)', gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }} role="img" aria-label="Activity heatmap">{cells.flat().map(d => {
    const s = summaries.get(d); const l = d > t ? -1 : level(s ? Number(s.completion_pct) : undefined)
    return <div key={d} title={`${fmtShort(d)}: ${l < 0 ? 'upcoming' : s ? Math.round(s.completion_pct) + '%' : 'no activity'}`} className="aspect-square rounded-[3px]"
      style={{ background: l < 0 ? 'transparent' : l === 0 ? 'rgb(var(--ink) / .08)' : `rgb(var(--accent) / ${[0, .3, .5, .75, 1][l]})`, boxShadow: l === 4 ? '0 0 8px rgb(var(--accent) / .8)' : undefined }} /> })}</div>
    <div className="flex items-center gap-2 text-xs muted mt-2 flex-wrap">{LABELS.map((n, i) => <span key={n} className="flex items-center gap-1"><i className="inline-block w-3 h-3 rounded-[3px]" style={{ background: i === 0 ? 'rgb(var(--ink) / .08)' : `rgb(var(--accent) / ${[0, .3, .5, .75, 1][i]})` }} />{n}</span>)}</div></div>
}
