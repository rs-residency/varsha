import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { Glass, Bar, Empty, PageHeader } from '../components/ui'
import { Icon } from '../lib/icons'

export default function AchievementsPage() {
  const g = useGame(); const [cat, setCat] = useState('All')
  useEffect(() => { g.loadAchProgress() }, [g.unlocked.size]) // eslint-disable-line
  const cats = ['All', ...Array.from(new Set(g.achievements.map(a => a.category)))]
  const list = g.achievements.filter(a => cat === 'All' || a.category === cat).sort((a, b) => Number(g.unlocked.has(b.id)) - Number(g.unlocked.has(a.id)) || a.name.localeCompare(b.name))
  const n = g.achievements.filter(a => g.unlocked.has(a.id)).length
  return <div className="grid gap-4 stagger"><PageHeader title="Trophies" sub={`${n} of ${g.achievements.length} unlocked`} />
    <div className="hscroll">{cats.map(c => <button key={c} className="chip" data-on={cat === c} onClick={() => setCat(c)}>{c}</button>)}</div>
    {list.length === 0 && <Glass className="p-5"><Empty title="No achievements here" /></Glass>}
    <div className="grid sm:grid-cols-2 gap-3">{list.map(a => { const u = g.unlocked.get(a.id); const p = g.achProgress.get(a.id); const secret = a.hidden && !u
      return <Glass key={a.id} className="p-4 !rounded-[calc(var(--radius)*.8)]" style={{ opacity: u ? 1 : .72 }}><div className="relative z-10 flex gap-3">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0" style={{ background: u ? 'linear-gradient(135deg,#ffd60a,#ff9f0a)' : 'rgb(var(--ink) / .1)', color: u ? '#1a1300' : undefined, boxShadow: u ? '0 0 22px rgba(255,214,10,.5)' : undefined }}>
          {secret ? <Lock size={20} /> : <Icon name={a.icon} size={22} />}</div>
        <div className="min-w-0 flex-1"><div className="font-semibold">{secret ? 'Hidden achievement' : a.name}</div><div className="text-sm muted">{secret ? 'Keep playing to discover it.' : a.description}</div>
          {!secret && !u && p && <div className="mt-2"><Bar pct={(p.value / p.target) * 100} /><div className="text-xs muted mt-1">{Math.min(p.value, p.target).toLocaleString()} / {p.target.toLocaleString()}</div></div>}
          <div className="text-xs mt-1.5 muted">{u ? `Unlocked ${new Date(u).toLocaleDateString()}` : 'Locked'}{a.xp_reward > 0 && !secret ? ` · +${a.xp_reward} XP` : ''}</div></div></div></Glass> })}</div></div>
}
