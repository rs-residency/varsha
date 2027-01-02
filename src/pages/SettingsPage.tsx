import { useEffect, useState } from 'react'
import { Plus, ArrowUp, ArrowDown, Archive, ArchiveRestore, Trash2, Bell, Download, Upload, ShieldCheck, Camera, User, ListChecks, Zap, TrendingUp, Swords, Trophy, Flame, Palette, LayoutGrid, Volume2, FileDown, Database, ChevronRight, ChevronLeft } from 'lucide-react'
import { useGame } from '../context/GameContext'
import { Glass, Label, Toggle, Row, Title, Bar, Empty, PageHeader, Segmented } from '../components/ui'
import { useMedia } from '../lib/hooks'
import { QuestForm } from '../components/QuestForm'
import { Icon, ICON_CHOICES } from '../lib/icons'
import { supabase, uploadImage, fetchAll } from '../lib/supabase'
import { THEMES, FONTS, DEFAULT_CONFIG } from '../lib/theme'
import { askPermission, notifSupported } from '../lib/notify'
import { buildReport, type ReportKind } from '../lib/reports'
import { download, exportAll, restoreBackup, toCsv } from '../lib/backup'
import { today } from '../lib/dates'
import { flags, sfx, SOUND_NAMES } from '../lib/sound'
import type { Habit, ThemeConfig } from '../lib/types'

/** Text/number input that saves when focus leaves, so each keystroke isn't a network call. */
function Commit({ value, onCommit, type = 'text', className = '', ...r }: { value: string | number | null; onCommit: (v: string) => void; type?: string; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  const [v, setV] = useState(String(value ?? '')); useEffect(() => setV(String(value ?? '')), [value])
  return <input {...r} type={type} className={`field ${className}`} value={v} onChange={e => setV(e.target.value)} onBlur={() => v !== String(value ?? '') && onCommit(v)} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
}
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const TABS = ['Player profile', 'Habits', 'XP rules', 'Level system', 'Quests', 'Achievements', 'Streaks and ranks', 'Theme', 'Dashboard layout', 'Notifications', 'Sound and haptics', 'Export data', 'Backup and restore', 'Privacy and security']

function useDb() { const g = useGame(); return async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) g.toast('error', error.message); else await g.reload(); return !error } }

function ProfileTab() {
  const g = useGame(); const [busy, setBusy] = useState(false)
  const up = async (f: File | undefined, key: 'avatar_url' | 'background_url', folder: string) => { if (!f) return; setBusy(true); try { await g.updateProfile({ [key]: await uploadImage(g.uid, folder, f) } as any) } catch (e: any) { g.toast('error', e.message) } setBusy(false) }
  return <div className="grid gap-4 stagger">
    <div><Label>Player name</Label><Commit value={g.profile!.player_name} onCommit={v => v.trim() && g.updateProfile({ player_name: v.trim() })} /></div>
    <div><Label>Custom title (replaces your level title)</Label><Commit value={g.profile!.custom_title} placeholder={g.levelInfo.cur.title} onCommit={v => g.updateProfile({ custom_title: v.trim() || null })} /></div>
    <div><Label>Profile accent color (used by Apple Liquid Glass)</Label><input type="color" className="h-10 w-20 rounded-xl bg-transparent" value={g.profile!.accent_color || '#0A84FF'} onChange={e => g.updateProfile({ accent_color: e.target.value })} /></div>
    <div className="flex gap-2 flex-wrap"><label className="btn cursor-pointer"><Camera size={15} />{busy ? 'Uploading' : 'Upload avatar'}<input type="file" accept="image/*" className="hidden" onChange={e => up(e.target.files?.[0], 'avatar_url', 'avatar')} /></label>
      <label className="btn cursor-pointer"><Camera size={15} />Upload background<input type="file" accept="image/*" className="hidden" onChange={e => up(e.target.files?.[0], 'background_url', 'background')} /></label>
      {g.profile!.background_url && <button className="btn" onClick={() => g.updateProfile({ background_url: null })}>Remove background</button>}</div></div>
}

function HabitsTab() {
  const g = useGame(); const db = useDb(); const [arch, setArch] = useState(false); const [nh, setNh] = useState<any>({ name: '', icon: 'star', xp: 10, type: 'boolean', target: '', cat: '' }); const [nc, setNc] = useState('')
  const upd = (id: string, p: any) => db(supabase.from('habits').update(p).eq('id', id))
  const live = g.habits.filter(h => !h.archived_at)
  const move = async (id: string, dir: number) => { const i = live.findIndex(h => h.id === id), j = i + dir; if (j < 0 || j >= live.length) return; const a = [...live];[a[i], a[j]] = [a[j], a[i]]
    await Promise.all(a.map((h, k) => h.sort_order !== k + 1 ? supabase.from('habits').update({ sort_order: k + 1 }).eq('id', h.id) : null)); await g.reload() }
  const add = async () => { if (!nh.name.trim()) return g.toast('error', 'Name your habit'); const ok = await db(supabase.from('habits').insert({ user_id: g.uid, name: nh.name.trim(), icon: nh.icon, xp_reward: Number(nh.xp), tracking_type: nh.type,
    target_value: nh.target === '' ? null : Number(nh.target), category_id: nh.cat || null, sort_order: live.length + 1 })); if (ok) setNh({ ...nh, name: '' }) }
  const H = (h: Habit) => <div key={h.id} className="glass-inner p-3 grid gap-2.5" style={{ opacity: h.archived_at ? .6 : 1 }}>
    <div className="flex items-center gap-2"><select aria-label="Icon" className="field !w-auto" value={h.icon || ''} onChange={e => upd(h.id, { icon: e.target.value })}>{[...new Set([h.icon || 'star', ...ICON_CHOICES])].map(i => <option key={i} value={i}>{i}</option>)}</select>
      <Commit value={h.name} onCommit={v => v.trim() && upd(h.id, { name: v.trim() })} aria-label="Habit name" />
      <input type="color" aria-label="Color" className="h-9 w-10 rounded-lg bg-transparent shrink-0" value={h.color || '#0A84FF'} onChange={e => upd(h.id, { color: e.target.value })} /></div>
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
      <div><Label>XP</Label><Commit type="number" min={0} value={h.xp_reward} onCommit={v => upd(h.id, { xp_reward: Math.max(0, Number(v) || 0) })} /></div>
      <div><Label>Tracking</Label><select className="field" value={h.tracking_type} onChange={e => upd(h.id, { tracking_type: e.target.value })}><option value="boolean">Yes / no</option><option value="numeric">Number</option><option value="duration">Minutes</option></select></div>
      <div><Label>Target</Label><Commit type="number" min={0} value={h.target_value} onCommit={v => upd(h.id, { target_value: v === '' ? null : Number(v) })} /></div>
      <div><Label>Category</Label><select className="field" value={h.category_id || ''} onChange={e => upd(h.id, { category_id: e.target.value || null })}><option value="">None</option>{g.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div><Label>Counts toward</Label><select className="field" value={h.frequency?.type ?? 'daily'} onChange={e => upd(h.id, { frequency: { type: e.target.value } })}><option value="daily">Daily score</option><option value="optional">Bonus only</option></select></div></div>
    <div className="flex gap-2 justify-end">{!h.archived_at && <><button className="btn !p-2" aria-label="Move up" onClick={() => move(h.id, -1)}><ArrowUp size={15} /></button><button className="btn !p-2" aria-label="Move down" onClick={() => move(h.id, 1)}><ArrowDown size={15} /></button></>}
      <button className="btn" onClick={() => upd(h.id, { archived_at: h.archived_at ? null : new Date().toISOString() })}>{h.archived_at ? <><ArchiveRestore size={15} />Restore</> : <><Archive size={15} />Archive</>}</button></div></div>
  return <div className="grid gap-4">
    <p className="text-sm muted">Archiving hides a habit from today onward. Every past entry, XP award and report keeps its original name and value.</p>
    <div className="grid gap-3">{live.map(H)}</div>
    <div className="glass-inner p-3 grid gap-2.5"><div className="font-semibold">Add a habit</div><div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      <div className="col-span-2 sm:col-span-1"><Label>Name</Label><input className="field" value={nh.name} onChange={e => setNh({ ...nh, name: e.target.value })} /></div>
      <div><Label>Icon</Label><select className="field" value={nh.icon} onChange={e => setNh({ ...nh, icon: e.target.value })}>{ICON_CHOICES.map(i => <option key={i}>{i}</option>)}</select></div>
      <div><Label>XP</Label><input type="number" className="field" min={0} value={nh.xp} onChange={e => setNh({ ...nh, xp: e.target.value })} /></div>
      <div><Label>Tracking</Label><select className="field" value={nh.type} onChange={e => setNh({ ...nh, type: e.target.value })}><option value="boolean">Yes / no</option><option value="numeric">Number</option><option value="duration">Minutes</option></select></div>
      <div><Label>Target</Label><input type="number" className="field" value={nh.target} onChange={e => setNh({ ...nh, target: e.target.value })} /></div>
      <div><Label>Category</Label><select className="field" value={nh.cat} onChange={e => setNh({ ...nh, cat: e.target.value })}><option value="">None</option>{g.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div></div>
      <button className="btn btn-primary justify-self-start" onClick={add}><Plus size={15} />Add habit</button></div>
    <div><Title>Categories</Title><div className="grid gap-2">{g.categories.map(c => <div key={c.id} className="flex gap-2"><Commit value={c.name} onCommit={v => v.trim() && db(supabase.from('habit_categories').update({ name: v.trim() }).eq('id', c.id))} aria-label="Category name" />
      <button className="btn btn-danger !p-2" aria-label={`Delete ${c.name}`} onClick={() => confirm(`Delete category "${c.name}"? Its habits stay, uncategorised.`) && db(supabase.from('habit_categories').delete().eq('id', c.id))}><Trash2 size={15} /></button></div>)}
      <div className="flex gap-2"><input className="field" placeholder="New category" value={nc} onChange={e => setNc(e.target.value)} /><button className="btn" onClick={async () => { if (nc.trim() && await db(supabase.from('habit_categories').insert({ user_id: g.uid, name: nc.trim(), sort_order: g.categories.length + 1 }))) setNc('') }}>Add</button></div></div></div>
    <button className="btn justify-self-start" onClick={() => setArch(!arch)}>{arch ? 'Hide' : 'Show'} archived habits ({g.habits.filter(h => h.archived_at).length})</button>
    {arch && <div className="grid gap-3">{g.habits.filter(h => h.archived_at).map(H)}</div>}</div>
}

function XpTab() {
  const g = useGame(); const db = useDb()
  return <div className="grid gap-2"><p className="text-sm muted mb-2">Changing a reward affects future completions. XP already earned keeps the value it was awarded at, so history stays accurate.</p>
    {g.habits.filter(h => !h.archived_at).map(h => <div key={h.id} className="flex items-center gap-3"><Icon name={h.icon} size={18} /><span className="flex-1">{h.name}</span><div className="w-28"><Commit type="number" min={0} value={h.xp_reward} aria-label={`${h.name} XP`} onCommit={v => db(supabase.from('habits').update({ xp_reward: Math.max(0, Number(v) || 0) }).eq('id', h.id))} /></div><span className="muted text-sm">XP</span></div>)}</div>
}

function LevelTab() {
  const g = useGame(); const [base, setBase] = useState(String(g.levels[1]?.xp_required ?? 100)); const [grow, setGrow] = useState(String(g.settings!.level_growth))
  const preview = Array.from({ length: 12 }, (_, i) => { const l = i + 1; return { l, xp: Number(base) * (l - 1) + (Number(grow) * (l - 1) * (l - 2)) / 2 } })
  const rebuild = async () => { const { error } = await supabase.rpc('rebuild_levels', { p_base: Number(base), p_growth: Number(grow) }); if (error) g.toast('error', error.message); else { await g.reload(); g.toast('info', 'Level curve rebuilt') } }
  return <div className="grid gap-4"><div className="glass-inner p-3 grid gap-3"><div className="font-semibold">XP curve</div><p className="text-sm muted">XP for level L = base × (L−1) + growth × (L−1)(L−2) / 2. Levels beyond the table extend automatically.</p>
    <div className="grid grid-cols-2 gap-3"><div><Label>Base XP per level</Label><input className="field" type="number" min={1} value={base} onChange={e => setBase(e.target.value)} /></div><div><Label>Growth per level</Label><input className="field" type="number" min={0} value={grow} onChange={e => setGrow(e.target.value)} /></div></div>
    <div className="text-xs muted grid grid-cols-3 sm:grid-cols-6 gap-1">{preview.map(p => <span key={p.l}>L{p.l}: {p.xp.toLocaleString()}</span>)}</div>
    <button className="btn btn-primary justify-self-start" onClick={rebuild}>Apply curve</button><p className="text-xs muted">Your level is recalculated from total XP. No XP is added or removed.</p></div>
    <div><Title>Player titles</Title><div className="grid gap-2">{g.levels.slice(0, 25).map(l => <div key={l.level} className="flex items-center gap-3"><span className="w-16 text-sm muted">Lv {l.level}</span><span className="w-20 text-xs muted">{l.xp_required.toLocaleString()} XP</span>
      <Commit value={l.title} aria-label={`Level ${l.level} title`} onCommit={async v => { await supabase.rpc('set_level_title', { p_level: l.level, p_title: v.trim() || l.title }); g.reload() }} /></div>)}</div></div></div>
}

function QuestsTab() {
  const g = useGame(); const db = useDb(); const [open, setOpen] = useState(false)
  return <div className="grid gap-3"><button className="btn btn-primary justify-self-start" onClick={() => setOpen(true)}><Plus size={15} />New quest</button>
    {g.quests.length === 0 && <Empty title="No quests" />}
    {g.quests.map(q => <div key={q.id} className="glass-inner p-3 grid gap-2"><div className="flex gap-2"><Commit value={q.title} aria-label="Quest title" onCommit={v => v.trim() && db(supabase.from('quests').update({ title: v.trim() }).eq('id', q.id))} /><span className="chip shrink-0 self-center capitalize">{q.period}</span></div>
      <div className="flex items-center gap-3 flex-wrap"><span className="text-sm muted">Target</span><div className="w-24"><Commit type="number" min={1} value={q.rule.target} aria-label="Target" onCommit={v => db(supabase.from('quests').update({ rule: { ...q.rule, target: Math.max(1, Number(v) || 1) } }).eq('id', q.id))} /></div>
        <span className="text-sm muted">XP</span><div className="w-24"><Commit type="number" min={0} value={q.xp_reward} aria-label="XP reward" onCommit={v => db(supabase.from('quests').update({ xp_reward: Math.max(0, Number(v) || 0) }).eq('id', q.id))} /></div>
        <Toggle on={q.active} label="Active" onChange={v => db(supabase.from('quests').update({ active: v }).eq('id', q.id))} />
        <button className="btn btn-danger !p-2 ml-auto" aria-label={`Delete ${q.title}`} onClick={() => confirm(`Delete "${q.title}"? Claimed rewards stay in your XP history.`) && db(supabase.from('quests').delete().eq('id', q.id))}><Trash2 size={15} /></button></div></div>)}
    <QuestForm open={open} onClose={() => setOpen(false)} /></div>
}

function AchTab() {
  const g = useGame(); const db = useDb(); const [f, setF] = useState<any>({ name: '', description: '', category: 'Special', type: 'habit_total', habit: '', count: 10, xp: 50, hidden: false })
  const TYPES: Record<string, string> = { habit_total: 'Total completions of a habit', habit_run: 'Consecutive days of a habit', total_completed: 'Total quests completed', overall_streak: 'Overall streak (days)', perfect_run: 'Perfect days in a row', level: 'Reach a level', total_xp: 'Total XP' }
  const needH = f.type.startsWith('habit_')
  const add = async () => { if (!f.name.trim()) return g.toast('error', 'Name the achievement'); if (needH && !f.habit) return g.toast('error', 'Choose a habit')
    const rule: any = { type: f.type, count: Number(f.count) }; if (needH) rule.habit = f.habit
    if (await db(supabase.from('achievements').insert({ user_id: g.uid, code: 'custom-' + crypto.randomUUID().slice(0, 8), name: f.name.trim(), description: f.description || null, category: f.category, icon: 'award', hidden: f.hidden, rule, xp_reward: Number(f.xp) }))) { await supabase.rpc('sync_progress', { p_today: today() }); g.reload() } }
  return <div className="grid gap-3">{g.achievements.map(a => <div key={a.id} className="glass-inner p-3 grid gap-2"><div className="flex gap-2"><Commit value={a.name} aria-label="Name" onCommit={v => v.trim() && db(supabase.from('achievements').update({ name: v.trim() }).eq('id', a.id))} />
    <button className="btn btn-danger !p-2" aria-label={`Delete ${a.name}`} onClick={() => confirm(`Delete "${a.name}"?`) && db(supabase.from('achievements').delete().eq('id', a.id))}><Trash2 size={15} /></button></div>
    <Commit value={a.description} aria-label="Description" onCommit={v => db(supabase.from('achievements').update({ description: v }).eq('id', a.id))} />
    <div className="flex items-center gap-3 flex-wrap text-sm muted">Target<div className="w-24"><Commit type="number" min={1} value={a.rule.count} aria-label="Target" onCommit={v => db(supabase.from('achievements').update({ rule: { ...a.rule, count: Math.max(1, Number(v) || 1) } }).eq('id', a.id))} /></div>
      XP<div className="w-24"><Commit type="number" min={0} value={a.xp_reward} aria-label="XP" onCommit={v => db(supabase.from('achievements').update({ xp_reward: Math.max(0, Number(v) || 0) }).eq('id', a.id))} /></div>Hidden<Toggle on={a.hidden} label="Hidden" onChange={v => db(supabase.from('achievements').update({ hidden: v }).eq('id', a.id))} /></div></div>)}
    <div className="glass-inner p-3 grid gap-2"><div className="font-semibold">Create an achievement</div>
      <input className="field" placeholder="Name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /><input className="field" placeholder="Description" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
      <select className="field" aria-label="Category" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{['Nutrition', 'Fitness', 'Consistency', 'Steps', 'Daily discipline', 'XP milestones', 'Special'].map(c => <option key={c}>{c}</option>)}</select>
      <select className="field" aria-label="Unlock rule" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      {needH && <select className="field" aria-label="Habit" value={f.habit} onChange={e => setF({ ...f, habit: e.target.value })}><option value="">Choose habit…</option>{g.habits.map(h => <option key={h.id} value={h.key}>{h.name}</option>)}</select>}
      <div className="grid grid-cols-2 gap-2"><input className="field" type="number" min={1} aria-label="Target" value={f.count} onChange={e => setF({ ...f, count: e.target.value })} /><input className="field" type="number" min={0} aria-label="XP reward" value={f.xp} onChange={e => setF({ ...f, xp: e.target.value })} /></div>
      <Row label="Hidden until unlocked"><Toggle on={f.hidden} label="Hidden" onChange={v => setF({ ...f, hidden: v })} /></Row><button className="btn btn-primary justify-self-start" onClick={add}>Create</button></div></div>
}

function StreakTab() {
  const g = useGame(); const s = g.settings!; const [nk, setNk] = useState(''); const [nv, setNv] = useState('')
  const th = s.rank_thresholds
  return <div className="grid gap-5">
    <div><Label>A day counts toward your streak at or above this completion %</Label><div className="w-28"><Commit type="number" min={1} max={100} value={s.streak_min_pct} onCommit={v => g.updateSettings({ streak_min_pct: Math.min(100, Math.max(1, Number(v) || 70)) })} /></div></div>
    <div><Label>Rest days (never break your streak)</Label><div className="flex gap-2 flex-wrap">{DAYS.map((d, i) => <button key={d} className="chip" data-on={s.rest_days.includes(i)} onClick={() => g.updateSettings({ rest_days: s.rest_days.includes(i) ? s.rest_days.filter(x => x !== i) : [...s.rest_days, i] })}>{d}</button>)}</div></div>
    <div><Label>Streak milestone rewards (each is paid once, ever)</Label><div className="grid gap-2">{Object.entries(s.streak_rewards).sort((a, b) => +a[0] - +b[0]).map(([k, v]) => <div key={k} className="flex items-center gap-2"><span className="w-24 text-sm">{k} days</span><div className="w-28"><Commit type="number" min={0} value={v} aria-label={`${k}-day reward`} onCommit={x => g.updateSettings({ streak_rewards: { ...s.streak_rewards, [k]: Math.max(0, Number(x) || 0) } })} /></div><span className="muted text-sm">XP</span>
      <button className="btn btn-danger !p-2" aria-label={`Remove ${k}-day reward`} onClick={() => { const n = { ...s.streak_rewards }; delete n[k]; g.updateSettings({ streak_rewards: n }) }}><Trash2 size={14} /></button></div>)}
      <div className="flex gap-2"><input className="field w-28" type="number" min={1} placeholder="Days" value={nk} onChange={e => setNk(e.target.value)} /><input className="field w-28" type="number" min={0} placeholder="XP" value={nv} onChange={e => setNv(e.target.value)} />
        <button className="btn" onClick={() => { if (nk && nv) { g.updateSettings({ streak_rewards: { ...s.streak_rewards, [nk]: Number(nv) } }); setNk(''); setNv('') } }}>Add</button></div></div></div>
    <div><Label>Daily rank thresholds (minimum %)</Label><div className="grid grid-cols-4 gap-2">{(['S', 'A', 'B', 'C'] as const).map(r => <div key={r}><div className="text-sm font-bold mb-1">{r} rank</div><Commit type="number" min={1} max={100} value={th[r]} onCommit={v => g.updateSettings({ rank_thresholds: { ...th, [r]: Math.min(100, Math.max(1, Number(v) || th[r])) } })} /></div>)}</div>
      <p className="text-xs muted mt-2">D rank is anything below C. New thresholds apply to days you log or edit from now on.</p></div></div>
}

function ThemeTab() {
  const g = useGame(); const t = g.theme!; const c = { ...DEFAULT_CONFIG, ...t.config } as any
  const cfg = (p: Partial<ThemeConfig>) => g.updateTheme({ config: { ...t.config, ...p } })
  const Slider = ({ k, label, min, max, step = 1 }: { k: string; label: string; min: number; max: number; step?: number }) => <div><Label>{label}: {c[k]}</Label><input type="range" className="w-full accent-[rgb(var(--accent))]" min={min} max={max} step={step} value={c[k]} onChange={e => cfg({ [k]: Number(e.target.value) } as any)} /></div>
  const bg = (t.config.bg || '#0b1226,#1b2a52,#3b2a6b').split(',')
  return <div className="grid gap-5">
    <div><Label>Theme</Label><div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{THEMES.map(x => { const on = t.base === x.id; const b = x.dark.bg; return <button key={x.id} onClick={() => g.updateTheme({ base: x.id, config: { ...t.config, accent: undefined } })} className="press text-left rounded-2xl p-1.5 glass-inner" aria-pressed={on} style={{ boxShadow: on ? '0 0 0 2px rgb(var(--accent)), 0 8px 24px -10px rgb(var(--accent))' : undefined }}>
      <span className="block h-16 rounded-xl relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${b[0]}, ${b[1]} 55%, ${b[2]})` }}><span className="absolute right-2 bottom-2 w-5 h-5 rounded-full border border-white/50" style={{ background: x.accent, boxShadow: `0 0 14px ${x.accent}` }} /><span className="absolute left-2 top-2 w-10 h-3 rounded-full bg-white/25" /><span className="absolute left-2 top-7 w-6 h-3 rounded-full bg-white/15" /></span>
      <span className="block text-[.8rem] font-semibold px-1 pt-1.5 pb-0.5">{x.name}</span></button> })}</div></div>
    <div><Label>Appearance</Label><Segmented id="mode" value={t.mode} onChange={m => g.updateTheme({ mode: m })} options={[{ v: 'system', label: 'Automatic' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }]} /><p className="text-xs muted mt-1.5">Some themes are fixed to light or dark by design.</p></div>
    <div className="grid sm:grid-cols-2 gap-4"><Slider k="blur" label="Blur" min={0} max={60} /><Slider k="transparency" label="Glass transparency" min={.2} max={2.2} step={.05} /><Slider k="radius" label="Card radius" min={4} max={44} /><Slider k="border" label="Border brightness" min={0} max={2} step={.1} />
      <Slider k="shadow" label="Shadow" min={0} max={2} step={.1} /><Slider k="fontSize" label="Font size" min={13} max={20} /><Slider k="speed" label="Animation speed" min={.4} max={2.5} step={.1} /></div>
    <div className="grid sm:grid-cols-2 gap-4"><div><Label>Font</Label><select className="field" value={c.font} onChange={e => cfg({ font: e.target.value })}>{Object.keys(FONTS).map(f => <option key={f} value={f}>{f}</option>)}</select></div>
      <div><Label>Accent color</Label><input type="color" className="h-10 w-20 rounded-xl bg-transparent" value={t.config.accent || THEMES.find(x => x.id === t.base)?.accent || '#0A84FF'} onChange={e => cfg({ accent: e.target.value })} /> <button className="btn ml-2" onClick={() => cfg({ accent: undefined })}>Reset</button></div></div>
    {t.base === 'custom' && <div><Label>Custom background gradient</Label><div className="flex gap-3">{[0, 1, 2].map(i => <input key={i} type="color" aria-label={`Background color ${i + 1}`} className="h-10 w-16 rounded-xl bg-transparent" value={bg[i]} onChange={e => { const n = [...bg]; n[i] = e.target.value; cfg({ bg: n.join(',') }) }} />)}</div></div>}
    <Row label="Floating background glow"><Toggle on={c.particles} label="Background glow" onChange={v => cfg({ particles: v })} /></Row>
    <div><Label>Level-up effect</Label><div className="flex gap-2">{(['burst', 'rain', 'minimal'] as const).map(x => <button key={x} className="chip capitalize" data-on={c.levelup === x} onClick={() => cfg({ levelup: x })}>{x}</button>)}</div></div>
    <Glass className="p-4"><div className="relative z-10"><div className="font-semibold mb-2">Live preview</div><Bar pct={62} /><div className="flex gap-2 mt-3"><button className="btn btn-primary">Primary</button><button className="btn">Secondary</button></div></div></Glass>
    <button className="btn justify-self-start" onClick={() => g.updateTheme({ config: {} })}>Reset theme options</button></div>
}

function LayoutTab() {
  const g = useGame(); const NAMES: Record<string, string> = { hero: 'Player', quests: 'Daily quests', progress: 'Daily progress', streak: 'Streak', achievements: 'Recent achievements', stats: 'Quick statistics', heatmap: 'Activity heatmap' }
  const cur = g.settings!.dashboard_layout; const item = (id: string) => cur.find(i => i.id === id) || { id }
  const cols = (g.theme?.config?.columns ?? 2) as 1 | 2 | 3; const spanOf = (id: string) => { const i: any = item(id); return Math.min(cols, i.span ?? (i.wide ? 2 : 1)) }
  const cfg = (p: Partial<ThemeConfig>) => g.updateTheme({ config: { ...g.theme!.config, ...p } })
  const set = (id: string, p: any) => { const base = cur.length ? cur : Object.keys(NAMES).map(i => ({ id: i })); g.updateSettings({ dashboard_layout: base.map(i => i.id === id ? { ...i, ...p } : i) }) }
  return <div className="grid gap-1"><p className="text-sm muted mb-2">Drag to reorder from the dashboard itself with Customize. Here you can choose the grid, and show, hide and resize sections.</p>
    <Row label="Columns"><div className="flex gap-2">{([1, 2, 3] as const).map(n => <button key={n} className="chip" data-on={cols === n} onClick={() => cfg({ columns: n })}>{n}</button>)}</div></Row>
    <Row label="Compact spacing"><Toggle on={!!g.theme?.config?.compact} label="Compact spacing" onChange={v => cfg({ compact: v })} /></Row>
    {Object.entries(NAMES).map(([id, n]) => <Row key={id} label={n} hint={`Spans ${spanOf(id)} of ${cols} column${cols > 1 ? 's' : ''}`}><div className="flex items-center gap-3"><button className="chip" onClick={() => { const n = spanOf(id) >= cols ? 1 : spanOf(id) + 1; set(id, { span: n, wide: n > 1 }) }}>Resize</button><Toggle on={!(item(id) as any).hidden} label={`Show ${n}`} onChange={v => set(id, { hidden: !v })} /></div></Row>)}
    <button className="btn justify-self-start mt-2" onClick={() => g.updateSettings({ dashboard_layout: [] })}>Reset layout</button></div>
}

function NotifyTab() {
  const g = useGame(); const db = useDb(); const [perm, setPerm] = useState(notifSupported() ? Notification.permission : 'denied')
  const forHabit = (id: string) => g.reminders.find(r => r.habit_id === id)
  const save = (id: string, p: any) => { const r = forHabit(id); return db(r ? supabase.from('reminders').update(p).eq('id', r.id) : supabase.from('reminders').insert({ user_id: g.uid, habit_id: id, remind_time: '09:00', days: [0, 1, 2, 3, 4, 5, 6], enabled: true, ...p })) }
  return <div className="grid gap-4">
    {!notifSupported() ? <p className="muted text-sm">This browser doesn&apos;t support notifications.</p> : perm !== 'granted' ? <div className="glass-inner p-3 flex items-center justify-between gap-3"><span className="text-sm">Allow browser notifications to get reminders.</span><button className="btn btn-primary" onClick={async () => setPerm(await askPermission())}><Bell size={15} />Allow</button></div> : <p className="text-sm" style={{ color: '#30d158' }}>Notifications are allowed.</p>}
    <div className="glass-inner p-3 flex items-center justify-between gap-3"><div><div className="font-medium">End-of-day results</div><div className="text-sm muted">Your daily report pops up once after this hour</div></div><select className="field !w-auto" aria-label="Results hour" value={g.settings!.results_hour} onChange={e => g.updateSettings({ results_hour: Number(e.target.value) })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}</select></div>
    <p className="text-xs muted">Reminders fire while LifeQuest is open in a tab or installed window, and skip quests you&apos;ve already completed today.</p>
    {g.habits.filter(h => !h.archived_at).map(h => { const r = forHabit(h.id); return <div key={h.id} className="glass-inner p-3 grid gap-2"><div className="flex items-center gap-3"><Icon name={h.icon} size={18} /><span className="flex-1 font-medium">{h.name}</span>
      <input type="time" className="field !w-auto" aria-label={`${h.name} time`} value={r?.remind_time.slice(0, 5) || '09:00'} onChange={e => save(h.id, { remind_time: e.target.value })} /><Toggle on={!!r?.enabled} label={`${h.name} reminder`} onChange={v => save(h.id, { enabled: v })} /></div>
      {r && <div className="flex gap-1.5 flex-wrap">{DAYS.map((d, i) => <button key={d} className="chip" data-on={r.days.includes(i)} onClick={() => save(h.id, { days: r.days.includes(i) ? r.days.filter(x => x !== i) : [...r.days, i].sort() })}>{d}</button>)}</div>}</div> })}</div>
}

function ExportTab() {
  const g = useGame(); const [kind, setKind] = useState<ReportKind>('daily'); const [date, setDate] = useState(today()); const [busy, setBusy] = useState(false)
  const run = async (name: string, f: () => Promise<void>) => { setBusy(true); try { await f() } catch (e: any) { g.toast('error', e.message) } setBusy(false) }
  return <div className="grid gap-5"><div className="glass-inner p-3 grid gap-2"><div className="font-semibold">PDF report</div><div className="flex gap-2 flex-wrap items-center">
    {(['daily', 'weekly', 'monthly', 'yearly'] as const).map(k => <button key={k} className="chip capitalize" data-on={kind === k} onClick={() => setKind(k)}>{k}</button>)}<input type="date" className="field !w-auto" max={today()} value={date} onChange={e => setDate(e.target.value)} aria-label="Report date" />
    <button className="btn btn-primary" onClick={() => buildReport(kind, date, { player: g.profile!.player_name, level: g.levelInfo.cur.level, title: g.levelInfo.title, sums: g.summaries, entries: g.entries, habits: g.habits, cats: g.categories, minPct: g.settings!.streak_min_pct })}><Download size={15} />Download</button></div></div>
    <div className="glass-inner p-3 grid gap-2"><div className="font-semibold">CSV exports</div><div className="flex gap-2 flex-wrap">
      <button className="btn" disabled={busy} onClick={() => run('e', async () => download('lifequest-entries.csv', toCsv(await fetchAll<any>((f, t) => supabase.from('habit_entries').select('entry_date,habit_name_snapshot,completed,value,xp_snapshot,completed_at,details').order('entry_date').range(f, t))), 'text/csv'))}>Habit entries</button>
      <button className="btn" disabled={busy} onClick={() => run('s', async () => download('lifequest-daily-summaries.csv', toCsv(await fetchAll<any>((f, t) => supabase.from('daily_summaries').select('summary_date,completion_pct,xp_earned,rank,quests_completed,quests_total,notes').order('summary_date').range(f, t))), 'text/csv'))}>Daily summaries</button>
      <button className="btn" disabled={busy} onClick={() => run('x', async () => download('lifequest-xp-history.csv', toCsv(await fetchAll<any>((f, t) => supabase.from('xp_transactions').select('created_at,amount,source_type,reason,entry_date').order('created_at').range(f, t))), 'text/csv'))}>XP history</button></div></div></div>
}

function BackupTab() {
  const g = useGame(); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  return <div className="grid gap-4"><div className="glass-inner p-3 grid gap-2"><div className="font-semibold">Full JSON backup</div><p className="text-sm muted">Every table you own: habits, entries, summaries, XP history, quests, achievements, settings, themes.</p>
    <button className="btn btn-primary justify-self-start" disabled={busy} onClick={async () => { setBusy(true); try { download(`lifequest-backup-${today()}.json`, JSON.stringify(await exportAll(), null, 2)) } catch (e: any) { g.toast('error', e.message) } setBusy(false) }}><Download size={15} />Download backup</button></div>
    <div className="glass-inner p-3 grid gap-2"><div className="font-semibold">Restore from backup</div><p className="text-sm muted">Habits are matched by key. Entries are replayed through the same server rules the app uses, so XP, streaks and achievements are recalculated, not copied. Restoring twice never duplicates XP. Manual XP adjustments and unclaimed quest rewards aren&apos;t part of the replay.</p>
      <label className="btn cursor-pointer justify-self-start"><Upload size={15} />Choose backup file<input type="file" accept="application/json" className="hidden" disabled={busy} onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (!confirm('Restore this backup into your account?')) return; setBusy(true)
        try { const n = await restoreBackup(JSON.parse(await f.text()), g.uid, setMsg); await supabase.rpc('sync_progress', { p_today: today() }); await g.reload(); setMsg(`Restored ${n} entries.`) } catch (x: any) { setMsg(''); g.toast('error', x.message) } setBusy(false); e.target.value = '' }} /></label>{msg && <p className="text-sm" role="status">{msg}</p>}</div></div>
}

function PrivacyTab() {
  const g = useGame(); const [pw, setPw] = useState(''); const [priv, setPriv] = useState<boolean | null>(null)
  useEffect(() => { supabase.rpc('get_private_registration').then(r => setPriv(r.data as boolean)) }, [])
  return <div className="grid gap-5">
    <Row label="Private registration" hint="When on, nobody can create an account once yours exists."><Toggle on={!!priv} label="Private registration" onChange={async v => { const { error } = await supabase.rpc('set_private_registration', { p_on: v }); if (error) g.toast('error', error.message); else setPriv(v) }} /></Row>
    <div><Label>Change password</Label><div className="flex gap-2"><input className="field" type="password" minLength={8} autoComplete="new-password" placeholder="New password (8+ characters)" value={pw} onChange={e => setPw(e.target.value)} />
      <button className="btn" disabled={pw.length < 8} onClick={async () => { const { error } = await supabase.auth.updateUser({ password: pw }); if (error) g.toast('error', error.message); else { g.toast('info', 'Password updated'); setPw('') } }}>Update</button></div></div>
    <div className="flex gap-2 flex-wrap"><button className="btn" onClick={() => supabase.auth.signOut({ scope: 'global' })}><ShieldCheck size={15} />Sign out of all devices</button><button className="btn" onClick={() => supabase.auth.signOut()}>Sign out</button></div>
    <p className="text-xs muted">Your data is protected by row-level security: the database only returns rows that belong to your account, and XP can only be written by server functions.</p></div>
}

function SoundTab() {
  const g = useGame(); const c = { ...DEFAULT_CONFIG, ...g.theme!.config } as any; const muted: string[] = c.mutedSounds
  const cfg = (p: Partial<ThemeConfig>) => g.updateTheme({ config: { ...g.theme!.config, ...p } })
  return <div className="grid gap-2">
    <Row label="Game sounds" hint="Master switch for every sound effect"><Toggle on={g.settings!.sounds_enabled} label="Sounds" onChange={v => { flags.sounds = v; g.updateSettings({ sounds_enabled: v }) }} /></Row>
    <div className="py-2"><Label>Volume: {Math.round(c.volume * 100)}%</Label><input type="range" className="w-full accent-[rgb(var(--accent))]" min={0} max={1} step={.05} value={c.volume} onChange={e => { flags.volume = Number(e.target.value); cfg({ volume: Number(e.target.value) }) }} /></div>
    {(Object.keys(SOUND_NAMES) as (keyof typeof SOUND_NAMES)[]).map(k => <Row key={k} label={SOUND_NAMES[k]}><div className="flex items-center gap-3"><button className="chip" onClick={() => sfx[k]()}>Test</button>
      <Toggle on={!muted.includes(k)} label={SOUND_NAMES[k]} onChange={v => cfg({ mutedSounds: v ? muted.filter(x => x !== k) : [...muted, k] })} /></div></Row>)}
    <Row label="Haptic feedback" hint="Vibration on supported devices"><div className="flex items-center gap-3"><button className="chip" onClick={() => sfx.haptic([30, 40, 60])}>Test</button><Toggle on={g.settings!.haptics_enabled} label="Haptics" onChange={v => { flags.haptics = v; g.updateSettings({ haptics_enabled: v }) }} /></div></Row>
    <Row label="Animations" hint="Level-up cinematic, completion effects, motion"><Toggle on={g.settings!.animations_enabled} label="Animations" onChange={v => g.updateSettings({ animations_enabled: v })} /></Row></div>
}

const BODY: Record<string, () => JSX.Element> = { 'Player profile': ProfileTab, Habits: HabitsTab, 'XP rules': XpTab, 'Level system': LevelTab, Quests: QuestsTab, Achievements: AchTab, 'Streaks and ranks': StreakTab, Theme: ThemeTab,
  'Dashboard layout': LayoutTab, Notifications: NotifyTab, 'Sound and haptics': SoundTab, 'Export data': ExportTab, 'Backup and restore': BackupTab, 'Privacy and security': PrivacyTab }
const META: Record<string, [any, string]> = { 'Player profile': [User, '#0A84FF'], Habits: [ListChecks, '#30D158'], 'XP rules': [Zap, '#FFD60A'], 'Level system': [TrendingUp, '#BF5AF2'], Quests: [Swords, '#FF375F'], Achievements: [Trophy, '#FF9F0A'],
  'Streaks and ranks': [Flame, '#FF6B35'], Theme: [Palette, '#5E5CE6'], 'Dashboard layout': [LayoutGrid, '#64D2FF'], Notifications: [Bell, '#FF453A'], 'Sound and haptics': [Volume2, '#34C759'], 'Export data': [FileDown, '#0A84FF'],
  'Backup and restore': [Database, '#8E8E93'], 'Privacy and security': [ShieldCheck, '#30B0C7'] }
export default function SettingsPage() {
  const mobile = useMedia('(max-width: 1023px)'); const [tab, setTab] = useState<string | null>(null); const cur = tab ?? (mobile ? null : TABS[0]); const Body = cur ? BODY[cur] : null
  if (!cur || !Body) return <div className="grid gap-4 stagger"><PageHeader title="Settings" sub="Make everything yours" />
    <Glass className="!rounded-[calc(var(--radius)*.8)] overflow-hidden">{TABS.map((t, k) => { const [I, c] = META[t]; return <button key={t} onClick={() => setTab(t)} className="press w-full flex items-center gap-3 p-3.5 text-left" style={{ borderTop: k ? '1px solid rgb(var(--glass-rgb) / .12)' : 'none' }}>
      <span className="ico" style={{ ['--c' as any]: c }}><I size={18} /></span><span className="flex-1 font-semibold">{t}</span><ChevronRight size={18} className="muted" /></button> })}</Glass></div>
  return <div className="grid gap-4 stagger">
    {mobile ? <button className="btn self-start !pl-2.5 justify-self-start" onClick={() => setTab(null)}><ChevronLeft size={18} />Settings</button> : <PageHeader title="Settings" sub="Make everything yours" />}
    {!mobile && <div className="hscroll" role="tablist" aria-label="Settings sections">{TABS.map(t => <button key={t} role="tab" aria-selected={cur === t} className="chip whitespace-nowrap" data-on={cur === t} onClick={() => setTab(t)}>{t}</button>)}</div>}
    <Glass className="p-5"><div><h2 className="text-[1.5rem] font-extrabold tracking-tight mb-4">{cur}</h2><Body /></div></Glass></div>
}
