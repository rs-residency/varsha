import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react'
import { supabase, fetchAll, signedUrl } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { useFeedback } from './FeedbackContext'
import type { Habit, Category, Entry, Summary, Level, Stats, Achievement, Unlocked, Quest, QProgress, XpTx, Profile, Settings, ThemeRow, Reminder } from '../lib/types'
import { applyTheme } from '../lib/theme'
import { flags, sfx } from '../lib/sound'
import { checkReminders } from '../lib/notify'
import { today, addDays } from '../lib/dates'
import { rewardsBetween } from '../lib/rewards'
import { localSummary, levelForXp } from '../lib/local'

export interface SaveResult { xp_delta: number; total_xp: number; level: number; old_level: number; leveled_up: boolean; unlocked: string[]; milestones: number[]; streak: number; completed: boolean }
export interface SaveItem { habit: Habit; date: string; completed?: boolean; value?: number | null; details?: any }

interface Data {
  loading: boolean; error: string | null; historyLoaded: boolean
  profile: Profile | null; settings: Settings | null; theme: ThemeRow | null; stats: Stats
  levels: Level[]; habits: Habit[]; categories: Category[]; entries: Entry[]; summaries: Map<string, Summary>
  achievements: Achievement[]; unlocked: Map<string, string>; achProgress: Map<string, { value: number; target: number }>
  quests: Quest[]; qprogress: QProgress[]; xpTx: XpTx[]; reminders: Reminder[]; bgUrl: string | null; avatarUrl: string | null
}
interface GameState extends Data {
  uid: string; toast: (k: 'xp' | 'achievement' | 'streak' | 'error' | 'info', t: string) => void
  reload: () => Promise<void>; loadAchProgress: () => Promise<void>
  saveEntries: (items: SaveItem[], opts?: { quiet?: boolean }) => Promise<SaveResult | null>
  saveEntry: (h: Habit, date: string, o: { completed?: boolean; value?: number | null; details?: any }, quiet?: boolean) => Promise<SaveResult | null>
  claimQuest: (pid: string) => Promise<void>
  updateSettings: (p: Partial<Settings>) => Promise<void>; updateProfile: (p: Partial<Profile>) => Promise<void>; updateTheme: (p: Partial<ThemeRow>) => Promise<void>
  entriesOn: (date: string) => Entry[]; levelInfo: { cur: Level; next: Level | null; pct: number; into: number; need: number; title: string }
}
const Ctx = createContext<GameState>(null as any)
export const useGame = () => useContext(Ctx)
const EMPTY_STATS: Stats = { total_xp: 0, current_level: 1, current_streak: 0, longest_streak: 0 }
const NONE: Entry[] = []
const INIT: Data = { loading: true, error: null, historyLoaded: false, profile: null, settings: null, theme: null, stats: EMPTY_STATS, levels: [], habits: [], categories: [], entries: [], summaries: new Map(),
  achievements: [], unlocked: new Map(), achProgress: new Map(), quests: [], qprogress: [], xpTx: [], reminders: [], bgUrl: null, avatarUrl: null }

export function GameProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth(); const uid = session!.user.id; const { toast, showLevelUp } = useFeedback()
  const [s, setS] = useState<Data>(INIT); const ref = useRef<Data>(INIT)
  const commit = useCallback((fn: (d: Data) => Partial<Data>) => { ref.current = { ...ref.current, ...fn(ref.current) }; setS(ref.current) }, [])
  const one = async (t: string) => { const { data, error } = await supabase.from(t).select('*'); if (error) throw error; return (data || []) as any[] }
  const sortCats = (c: Category[]) => [...c].sort((a, b) => a.sort_order - b.sort_order)

  /** Small, fast tables only: used after settings-type edits and by the Settings pages. */
  const reload = useCallback(async () => {
    const [profile, settings, themes, stats, levels, habits, cats, quests, reminders, ach, unl] = await Promise.all([one('profiles'), one('user_settings'), supabase.from('user_themes').select('*').eq('is_active', true).then(r => r.data || []),
      one('player_stats'), supabase.from('levels').select('*').order('level').then(r => r.data || []), supabase.from('habits').select('*').order('sort_order').then(r => r.data || []),
      one('habit_categories'), one('quests'), one('reminders'), one('achievements'), one('unlocked_achievements')])
    flags.sounds = settings[0].sounds_enabled; flags.haptics = settings[0].haptics_enabled
    commit(() => ({ profile: profile[0], settings: settings[0], theme: themes[0] || null, stats: stats[0] || EMPTY_STATS, levels: levels as Level[], habits: habits as Habit[], categories: sortCats(cats), quests, reminders,
      achievements: ach, unlocked: new Map(unl.map((u: Unlocked) => [u.achievement_id, u.unlocked_at])) }))
  }, [commit])

  const resolveImages = useCallback(async () => {
    const p = ref.current.profile; const [bg, av] = await Promise.all([p?.background_url ? signedUrl(p.background_url) : null, p?.avatar_url && !p.avatar_url.startsWith('preset:') ? signedUrl(p.avatar_url) : null])
    commit(() => ({ bgUrl: bg, avatarUrl: av }))
  }, [commit])

  // ---- boot: paint as soon as the essentials arrive, stream the rest in behind
  useEffect(() => {
    let dead = false; const t = today()
    ;(async () => {
      try {
        const settingsRow = await one('user_settings')
        if (!settingsRow[0]?.seeded) await supabase.rpc('ensure_seed')
        const [profile, settings, themes, stats, levels, habits, cats, ach, unl, quests, qp, reminders, entries, sums] = await Promise.all([one('profiles'), one('user_settings'),
          supabase.from('user_themes').select('*').eq('is_active', true).then(r => r.data || []), one('player_stats'), supabase.from('levels').select('*').order('level').then(r => r.data || []),
          supabase.from('habits').select('*').order('sort_order').then(r => r.data || []), one('habit_categories'), one('achievements'), one('unlocked_achievements'), one('quests'),
          supabase.from('quest_progress').select('*').gte('period_end', addDays(t, -45)).then(r => r.data || []), one('reminders'),
          fetchAll<Entry>((f, to) => supabase.from('habit_entries').select('*').is('deleted_at', null).gte('entry_date', addDays(t, -60)).order('entry_date').range(f, to)),
          fetchAll<Summary>((f, to) => supabase.from('daily_summaries').select('*').gte('summary_date', addDays(t, -200)).order('summary_date').range(f, to))])
        if (dead) return
        flags.sounds = settings[0].sounds_enabled; flags.haptics = settings[0].haptics_enabled
        commit(() => ({ loading: false, error: null, profile: profile[0], settings: settings[0], theme: themes[0] || null, stats: stats[0] || EMPTY_STATS, levels: levels as Level[], habits: habits as Habit[],
          categories: sortCats(cats), achievements: ach, unlocked: new Map(unl.map((u: Unlocked) => [u.achievement_id, u.unlocked_at])), quests, qprogress: qp as QProgress[], reminders, entries,
          summaries: new Map(sums.map(x => [x.summary_date, x])) }))
        resolveImages()
        // background: roll periods/streak forward, and pull the long history
        const [, olderE, olderS, tx] = await Promise.all([supabase.rpc('sync_progress', { p_today: t }),
          fetchAll<Entry>((f, to) => supabase.from('habit_entries').select('*').is('deleted_at', null).lt('entry_date', addDays(t, -60)).order('entry_date').range(f, to)),
          fetchAll<Summary>((f, to) => supabase.from('daily_summaries').select('*').lt('summary_date', addDays(t, -200)).order('summary_date').range(f, to)),
          fetchAll<XpTx>((f, to) => supabase.from('xp_transactions').select('*').order('created_at', { ascending: false }).range(f, to))])
        if (dead) return
        const [st, sm, qp2] = await Promise.all([one('player_stats'), supabase.from('daily_summaries').select('*').gte('summary_date', addDays(t, -7)).then(r => r.data || []),
          supabase.from('quest_progress').select('*').gte('period_end', addDays(t, -45)).then(r => r.data || [])])
        commit(d => { const m = new Map(d.summaries); [...olderS, ...sm].forEach((x: Summary) => m.set(x.summary_date, x))
          return { entries: [...olderE, ...d.entries], summaries: m, xpTx: tx, stats: st[0] || d.stats, qprogress: qp2 as QProgress[], historyLoaded: true } })
      } catch (e: any) { if (!dead) commit(() => ({ loading: false, error: e?.message || 'Could not load your data' })) }
    })()
    return () => { dead = true }
  }, [commit, resolveImages])

  useEffect(() => { if (!s.loading) applyTheme(s.theme, s.profile?.accent_color, s.bgUrl) }, [s.theme, s.profile?.accent_color, s.bgUrl, s.loading])
  useEffect(() => { const c = s.theme?.config; flags.volume = c?.volume ?? 1; flags.muted = new Set(c?.mutedSounds || []) }, [s.theme])
  useEffect(() => { const mq = window.matchMedia('(prefers-color-scheme: dark)'); const h = () => applyTheme(ref.current.theme, ref.current.profile?.accent_color, ref.current.bgUrl); mq.addEventListener('change', h); return () => mq.removeEventListener('change', h) }, [])
  useEffect(() => { const t = setInterval(() => { const c = ref.current; const d = today(); checkReminders(c.reminders, c.habits, id => c.entries.some(e => e.habit_id === id && e.entry_date === d && e.completed)) }, 30000); return () => clearInterval(t) }, [])

  const byDate = useMemo(() => { const m = new Map<string, Entry[]>(); for (const e of s.entries) { const a = m.get(e.entry_date); if (a) a.push(e); else m.set(e.entry_date, [e]) } return m }, [s.entries])
  const entriesOn = useCallback((d: string) => byDate.get(d) || NONE, [byDate])

  // ---- light refresh after saves: only what a save can change
  const fetchLevels = useCallback(async () => { const { data } = await supabase.from('levels').select('*').order('level'); if (data) commit(() => ({ levels: data as Level[] })); return (data || []) as Level[] }, [commit])
  const refreshAfterSave = useCallback(async (dates: string[], unlockedNew: boolean) => {
    const t = today(); const ds = [...new Set([...dates, t])]
    const [en, sm, st, qp, tx, unl] = await Promise.all([supabase.from('habit_entries').select('*').is('deleted_at', null).in('entry_date', dates).then(r => r.data || []),
      supabase.from('daily_summaries').select('*').in('summary_date', ds).then(r => r.data || []), one('player_stats'),
      supabase.from('quest_progress').select('*').gte('period_end', addDays(t, -45)).then(r => r.data || []),
      supabase.from('xp_transactions').select('*').order('created_at', { ascending: false }).limit(40).then(r => r.data || []),
      unlockedNew ? one('unlocked_achievements') : Promise.resolve(null)])
    if (st[0] && st[0].current_level > Math.max(0, ...ref.current.levels.map(l => l.level))) await fetchLevels()
    commit(d => { const m = new Map(d.summaries); sm.forEach((x: Summary) => m.set(x.summary_date, x))
      const seen = new Set((tx as XpTx[]).map(x => x.id)); const ds2 = new Set(dates)
      return { entries: [...d.entries.filter(e => !ds2.has(e.entry_date)), ...(en as Entry[])], summaries: m, stats: st[0] || d.stats, xpTx: [...(tx as XpTx[]), ...d.xpTx.filter(x => !seen.has(x.id))],
        qprogress: [...d.qprogress.filter(q => q.period_end < addDays(t, -45)), ...(qp as QProgress[])], unlocked: unl ? new Map(unl.map((u: Unlocked) => [u.achievement_id, u.unlocked_at])) : d.unlocked } })
  }, [commit, fetchLevels])

  const chain = useRef<Promise<any>>(Promise.resolve()); const pending = useRef(0); const dirty = useRef(new Set<string>()); const sawUnlock = useRef(false)

  const saveEntries: GameState['saveEntries'] = useCallback(async (items, opts) => {
    const d0 = ref.current; const st = d0.settings!; const nowIso = new Date().toISOString(); let delta = 0; const touched = new Set<string>()
    // 1) optimistic update: instant
    const next = [...d0.entries]
    for (const it of items) {
      const i = next.findIndex(e => e.habit_id === it.habit.id && e.entry_date === it.date); const old = i >= 0 ? next[i] : undefined; const h = it.habit
      let comp = !!it.completed; if (h.tracking_type === 'numeric' && h.target_value != null && it.value != null) comp = it.value >= Number(h.target_value)
      const snap = comp ? (old?.xp_snapshot || h.xp_reward) : 0
      delta += snap - (old?.completed ? old.xp_snapshot : 0); touched.add(it.date)
      const e: Entry = { id: old?.id || 'tmp-' + Math.random().toString(36).slice(2), habit_id: h.id, entry_date: it.date, habit_name_snapshot: h.name, completed: comp, value: it.value ?? null,
        completed_at: comp ? (old?.completed_at || nowIso) : null, details: it.details ?? {}, xp_snapshot: snap, deleted_at: null }
      if (i >= 0) next[i] = e; else next.push(e)
    }
    const sums = new Map(d0.summaries)
    for (const d of touched) sums.set(d, localSummary(d, next.filter(e => e.entry_date === d), d0.habits, st.rank_thresholds, sums.get(d), d === [...touched][0] ? delta : 0))
    const total = d0.stats.total_xp + delta
    commit(() => ({ entries: next, summaries: sums, stats: { ...d0.stats, total_xp: total, current_level: levelForXp(total, d0.levels) } }))
    if (!opts?.quiet) { if (delta > 0) { toast('xp', `+${delta} XP`); sfx.complete(); setTimeout(sfx.xp, 160) } else if (delta < 0) toast('info', `${delta} XP (undone)`); else sfx.click() }
    // 2) server, strictly in order
    pending.current++; touched.forEach(d => dirty.current.add(d))
    const payload = items.map(it => ({ habit: it.habit.id, date: it.date, completed: it.completed ?? null, value: it.value ?? null, details: it.details ?? {} }))
    const run = async (): Promise<SaveResult | null> => {
      const { data, error } = await supabase.rpc('set_habit_entries', { p_items: payload, p_today: today() })
      pending.current--
      if (error) { toast('error', error.message); if (pending.current === 0) { await refreshAfterSave([...dirty.current], false); dirty.current.clear() } return null }
      const r = data as SaveResult
      if (r.unlocked?.length) { sawUnlock.current = true; if (!opts?.quiet) r.unlocked.forEach((n, i) => setTimeout(() => { toast('achievement', `Achievement unlocked: ${n}`); sfx.achievement() }, 400 + i * 300)) }
      r.milestones?.forEach(m => toast('streak', `${m}-day streak bonus!`))
      commit(d => ({ stats: { ...d.stats, total_xp: r.total_xp, current_level: r.level, current_streak: r.streak } }))
      if (pending.current === 0) { const ds = [...dirty.current]; dirty.current.clear(); const un = sawUnlock.current; sawUnlock.current = false; refreshAfterSave(ds, un) }
      if (r.leveled_up) {
        const L = await fetchLevels(); const gained = r.total_xp - (L.find(l => l.level === r.old_level)?.xp_required ?? 0); const nl = L.find(l => l.level === r.level)
        showLevelUp({ level: r.level, title: nl?.title || `Level ${r.level}`, xpGained: Math.max(0, gained), rewards: [`New title: ${nl?.title || 'Level ' + r.level}`, ...rewardsBetween(r.old_level, r.level), ...(r.unlocked || []).map(n => `Achievement: ${n}`)] })
        if (st.animations_enabled !== false) sfx.levelup()
      }
      return r
    }
    const p = chain.current.then(run, run); chain.current = p.catch(() => null); return p
  }, [commit, toast, refreshAfterSave, showLevelUp, fetchLevels])

  const saveEntry: GameState['saveEntry'] = useCallback((h, date, o, quiet) => saveEntries([{ habit: h, date, ...o }], { quiet }), [saveEntries])

  const claimQuest = useCallback(async (pid: string) => {
    commit(d => ({ qprogress: d.qprogress.map(q => q.id === pid ? { ...q, claimed_at: new Date().toISOString() } : q) })); sfx.xp()
    const { data, error } = await supabase.rpc('claim_quest', { p_progress: pid })
    if (error) { toast('error', error.message); await refreshAfterSave([], false); return }
    toast('xp', `+${data.xp} XP quest reward`); (data.unlocked || []).forEach((n: string) => toast('achievement', `Achievement unlocked: ${n}`))
    commit(d => ({ stats: { ...d.stats, total_xp: data.total_xp, current_level: data.level } })); refreshAfterSave([], (data.unlocked || []).length > 0)
    if (data.leveled_up) { const L = await fetchLevels(); const nl = L.find(l => l.level === data.level); showLevelUp({ level: data.level, title: nl?.title || `Level ${data.level}`, xpGained: data.xp, rewards: [`New title: ${nl?.title}`, ...rewardsBetween(data.old_level, data.level)] }); sfx.levelup() }
  }, [commit, toast, refreshAfterSave, showLevelUp, fetchLevels])

  const loadAchProgress = useCallback(async () => { const { data } = await supabase.rpc('achievement_progress'); commit(() => ({ achProgress: new Map(((data || []) as any[]).map(x => [x.achievement_id, { value: Number(x.value), target: Number(x.target) }])) })) }, [commit])

  const patch = useCallback(async (table: string, match: Record<string, any>, p: any, apply: (d: Data) => Partial<Data>) => {
    commit(apply); const { error } = await supabase.from(table).update(p).match(match)
    if (error) { toast('error', error.message); await reload() }
  }, [commit, toast, reload])
  const updateSettings = useCallback((p: Partial<Settings>) => { if ('sounds_enabled' in p) flags.sounds = !!p.sounds_enabled; if ('haptics_enabled' in p) flags.haptics = !!p.haptics_enabled
    return patch('user_settings', { user_id: uid }, p, d => ({ settings: { ...d.settings!, ...p } })) }, [patch, uid])
  const updateProfile = useCallback(async (p: Partial<Profile>) => { await patch('profiles', { id: uid }, p, d => ({ profile: { ...d.profile!, ...p } })); if ('avatar_url' in p || 'background_url' in p) resolveImages() }, [patch, uid, resolveImages])
  const updateTheme = useCallback(async (p: Partial<ThemeRow>) => {
    const next = { ...ref.current.theme, ...p } as ThemeRow; commit(() => ({ theme: next }))
    const { error } = await supabase.from('user_themes').update({ base: next.base, mode: next.mode, config: next.config }).eq('user_id', uid).eq('is_active', true); if (error) toast('error', error.message)
  }, [commit, toast, uid])

  const levelInfo = useMemo(() => { const L = s.levels; const cur = L.find(l => l.level === s.stats.current_level) || { level: 1, xp_required: 0, title: 'Beginner' }; const next = L.find(l => l.level === cur.level + 1) || null
    const into = s.stats.total_xp - cur.xp_required; const need = next ? next.xp_required - cur.xp_required : 0
    return { cur, next, into, need, pct: next ? Math.max(0, Math.min(100, (into / need) * 100)) : 100, title: s.profile?.custom_title || cur.title } }, [s.levels, s.stats, s.profile])

  const value = useMemo<GameState>(() => ({ ...s, uid, toast, reload, loadAchProgress, saveEntries, saveEntry, claimQuest, updateSettings, updateProfile, updateTheme, entriesOn, levelInfo }),
    [s, uid, toast, reload, loadAchProgress, saveEntries, saveEntry, claimQuest, updateSettings, updateProfile, updateTheme, entriesOn, levelInfo])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
