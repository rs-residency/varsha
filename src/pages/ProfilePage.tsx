import { useState } from 'react'
import { Camera, LogOut, Flame, Trophy, Zap, CalendarDays, ListChecks, ChevronRight, Settings as Cog } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { Glass, Title, Bar, Label, PageHeader } from '../components/ui'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { Icon } from '../lib/icons'
import { FRAMES, PRESET_ICONS, PRESET_COLORS, frameStyle } from '../lib/rewards'
import { supabase, uploadImage } from '../lib/supabase'

export default function ProfilePage() {
  const g = useGame(); const [name, setName] = useState(g.profile!.player_name); const [title, setTitle] = useState(g.profile!.custom_title || ''); const [busy, setBusy] = useState(false)
  const days = new Set(g.entries.map(e => e.entry_date)).size
  const stats = [[Zap, 'Total XP', g.stats.total_xp.toLocaleString()], [ListChecks, 'Completed habits', g.entries.filter(e => e.completed).length.toLocaleString()], [Trophy, 'Achievements', `${g.unlocked.size}/${g.achievements.length}`],
    [Flame, 'Current streak', `${g.stats.current_streak} days`], [Flame, 'Longest streak', `${g.stats.longest_streak} days`], [CalendarDays, 'Days played', days]] as const
  return <div className="grid gap-4 stagger"><PageHeader title="Player profile" sub="Your character" />
    <Glass className="!rounded-[calc(var(--radius)*.8)] overflow-hidden">{[['/achievements', Trophy, 'Trophies', `${g.unlocked.size} of ${g.achievements.length} unlocked`, '#FFD60A'], ['/settings', Cog, 'Settings', 'Habits, XP, themes, sounds, backup', '#8E8E93']].map(([to, I, l, sub, c]: any, k) => <Link key={to} to={to} className="press flex items-center gap-3 p-3.5" style={{ borderTop: k ? '1px solid rgb(var(--glass-rgb) / .12)' : 'none' }}><span className="ico" style={{ ['--c' as any]: c }}><I size={18} /></span><span className="flex-1 min-w-0"><span className="block font-semibold">{l}</span><span className="block text-sm muted truncate">{sub}</span></span><ChevronRight size={18} className="muted" /></Link>)}</Glass>
    <Glass className="p-6"><div className="relative z-10 flex flex-col sm:flex-row gap-6 items-center sm:items-start">
      <label className="relative cursor-pointer group shrink-0"><Avatar size={112} />
        <span className="absolute bottom-0 right-0 btn !p-2"><Camera size={14} /></span>
        <input type="file" accept="image/*" className="hidden" aria-label="Upload avatar" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; setBusy(true); try { await g.updateProfile({ avatar_url: await uploadImage(g.uid, 'avatar', f) }) } catch (x: any) { g.toast('error', x.message) } setBusy(false) }} /></label>
      <div className="flex-1 w-full"><div className="eyebrow" style={{ color: 'rgb(var(--accent))' }}>Level {g.levelInfo.cur.level}</div><div className="text-3xl font-extrabold tracking-tight gradient-text">{g.levelInfo.title}</div>
        <div className="my-3"><Bar pct={g.levelInfo.pct} /><div className="text-sm muted mt-1">{g.levelInfo.next ? `${g.levelInfo.into.toLocaleString()} / ${g.levelInfo.need.toLocaleString()} XP to level ${g.levelInfo.next.level}` : 'Max level'}</div></div>
        <div className="grid sm:grid-cols-2 gap-3"><div><Label>Player name</Label><input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={40} /></div>
          <div><Label>Custom title (optional)</Label><input className="field" value={title} onChange={e => setTitle(e.target.value)} placeholder={g.levelInfo.cur.title} maxLength={40} /></div></div>
        <button className="btn btn-primary mt-3" disabled={busy || !name.trim()} onClick={() => g.updateProfile({ player_name: name.trim(), custom_title: title.trim() || null })}>Save profile</button></div></div></Glass>
    <Glass className="p-5"><div className="relative z-10 grid gap-4"><Title>Avatar</Title>
      <div><Label>Choose a preset avatar</Label><div className="flex flex-wrap gap-2">{PRESET_ICONS.map(ic => <button key={ic} className="btn !p-2.5" aria-label={`Preset ${ic}`} onClick={() => g.updateProfile({ avatar_url: `preset:${ic}:${(g.profile!.avatar_url || '').startsWith('preset:') ? g.profile!.avatar_url!.split(':')[2] : PRESET_COLORS[0]}` })}><Icon name={ic} size={18} /></button>)}</div>
        <div className="flex flex-wrap gap-2 mt-2">{PRESET_COLORS.map(c => <button key={c} aria-label={`Color ${c}`} className="w-7 h-7 rounded-full border border-white/40" style={{ background: c }} onClick={() => { const cur = g.profile!.avatar_url || ''; g.updateProfile({ avatar_url: `preset:${cur.startsWith('preset:') ? cur.split(':')[1] : PRESET_ICONS[0]}:${c}` }) }} />)}</div></div>
      <div><Label>Avatar frame (unlocked by level)</Label><div className="flex flex-wrap gap-3">{FRAMES.map(f => { const ok = f.level <= g.levelInfo.cur.level
        return <button key={f.id} disabled={!ok} aria-pressed={g.profile!.avatar_frame === f.id} onClick={() => g.updateProfile({ avatar_frame: f.id })} className="text-center text-xs disabled:opacity-40">
          <div className="w-12 h-12 rounded-full mx-auto mb-2" style={{ background: 'rgb(var(--ink) / .1)', ...frameStyle(f.id), outline: g.profile!.avatar_frame === f.id ? '2px solid rgb(var(--accent))' : 'none', outlineOffset: 6 }} />{f.name}<div className="muted">{ok ? 'Unlocked' : `Level ${f.level}`}</div></button> })}</div></div></div></Glass>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{stats.map(([I, l, v]) => <Glass key={l} className="p-4"><div className="relative z-10"><I size={17} className="muted" /><div className="text-2xl font-bold mt-1">{v}</div><div className="text-sm muted">{l}</div></div></Glass>)}</div>
    <Glass className="p-5"><div className="relative z-10"><Title>XP history</Title>{g.xpTx.length === 0 ? <p className="muted text-sm">No XP earned yet.</p> :
      <div className="max-h-96 overflow-auto"><table className="w-full text-sm"><thead className="muted text-left"><tr><th className="py-1 font-medium">When</th><th className="font-medium">Reason</th><th className="text-right font-medium">XP</th></tr></thead>
        <tbody>{g.xpTx.slice(0, 150).map(t => <tr key={t.id} className="border-t border-white/10"><td className="py-1.5 pr-2 whitespace-nowrap muted">{new Date(t.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</td><td>{t.reason}</td>
          <td className="text-right font-semibold" style={{ color: t.amount < 0 ? '#ff453a' : '#30d158' }}>{t.amount > 0 ? '+' : ''}{t.amount}</td></tr>)}</tbody></table></div>}</div></Glass>
    <button className="btn btn-danger justify-self-start" onClick={() => supabase.auth.signOut()}><LogOut size={15} />Sign out</button></div>
}
