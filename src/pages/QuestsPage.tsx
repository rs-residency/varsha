import { useState } from 'react'
import { Plus, Gift, Swords } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { Glass, Bar, Empty, Title, PageHeader, Segmented } from '../components/ui'
import { DayQuests } from '../components/QuestCards'
import { QuestForm } from '../components/QuestForm'
import { today, fmtShort } from '../lib/dates'

const DIFF: Record<string, string> = { easy: '#30d158', normal: '#0a84ff', hard: '#ff9f0a', epic: '#bf5af2' }
export default function QuestsPage() {
  const g = useGame(); const [tab, setTab] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('daily'); const [open, setOpen] = useState(false); const t = today()
  const list = g.quests.filter(q => q.active && q.period === tab)
  const prog = (qid: string) => g.qprogress.find(p => p.quest_id === qid && p.period_start <= t && p.period_end >= t) || g.qprogress.filter(p => p.quest_id === qid).sort((a, b) => b.period_start.localeCompare(a.period_start))[0]
  return <div className="grid gap-4 stagger"><PageHeader title="Quests" sub="Earn XP by finishing challenges" right={<button className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={16} />New</button>} />
    <Segmented id="q" label="Quest period" value={tab} onChange={setTab} options={[{ v: 'daily', label: 'Daily' }, { v: 'weekly', label: 'Weekly' }, { v: 'monthly', label: 'Monthly' }, { v: 'custom', label: 'Challenges' }]} />
    {tab === 'daily' && <Glass className="p-5"><div className="relative z-10"><Title>Habit quests today</Title><DayQuests date={t} /></div></Glass>}
    {list.length === 0 && tab !== 'daily' ? <Glass className="p-5"><Empty icon={<Swords />} title={`No ${tab === 'custom' ? 'challenges' : tab + ' quests'} yet`} hint="Create your own with New quest." /></Glass> : null}
    <div className="grid md:grid-cols-2 gap-3">{list.map(q => { const p = prog(q.id); const target = Number(q.rule.target || 1); const val = p && p.period_end >= t ? Number(p.progress) : 0; const pct = Math.min(100, (val / target) * 100)
      const done = !!p?.completed_at && p.period_end >= t || !!p?.completed_at && !p.claimed_at; const claimed = !!p?.claimed_at
      return <Glass key={q.id} className="p-4 !rounded-[calc(var(--radius)*.8)]"><div className="relative z-10">
        <div className="flex items-start justify-between gap-2"><div><div className="font-semibold">{q.title}</div><div className="text-sm muted">{q.description}</div></div>
          <span className="chip shrink-0" style={{ borderColor: DIFF[q.difficulty], color: DIFF[q.difficulty] }}>{q.difficulty}</span></div>
        <div className="mt-3"><Bar pct={pct} /><div className="flex justify-between text-xs muted mt-1.5"><span>{Math.round(val).toLocaleString()} / {target.toLocaleString()}</span><span>{p ? `Ends ${fmtShort(p.period_end)}` : ''} · +{q.xp_reward} XP</span></div></div>
        <div className="mt-3">{claimed ? <span className="text-sm font-semibold" style={{ color: '#30d158' }}>Reward claimed</span>
          : <button className="btn btn-primary w-full" disabled={!done} onClick={() => p && g.claimQuest(p.id)}><Gift size={15} />{done ? `Claim +${q.xp_reward} XP` : 'In progress'}</button>}</div></div></Glass> })}</div>
    <QuestForm open={open} onClose={() => setOpen(false)} /></div>
}
