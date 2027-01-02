import { supabase, fetchAll } from './supabase'

const TABLES = ['profiles', 'user_settings', 'user_themes', 'habit_categories', 'habits', 'habit_entries', 'daily_summaries', 'xp_transactions',
  'quests', 'quest_progress', 'achievements', 'unlocked_achievements', 'streaks', 'reminders', 'levels', 'player_stats'] as const

export function download(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export async function exportAll() {
  const out: Record<string, any[]> = {}
  for (const t of TABLES) out[t] = await fetchAll<any>((f, to) => supabase.from(t).select('*').range(f, to))
  return { app: 'lifequest', version: 1, exported_at: new Date().toISOString(), tables: out }
}
const csvCell = (v: any) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
export const toCsv = (rows: any[]) => { if (!rows.length) return ''; const cols = Object.keys(rows[0]); return [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\n') }

/**
 * Restore rebuilds progress through the same server function the app uses (set_habit_entry), so XP, streaks,
 * summaries and achievements are recomputed from the entries rather than pasted in. Habits are matched by key.
 */
export async function restoreBackup(file: any, uid: string, onProgress: (m: string) => void) {
  if (file?.app !== 'lifequest' || !file.tables) throw new Error('This is not a LifeQuest backup file')
  const T = file.tables as Record<string, any[]>
  const strip = (r: any, extra: string[] = []) => { const c = { ...r }; ['created_at', 'updated_at', 'user_id', ...extra].forEach(k => delete c[k]); return c }

  onProgress('Restoring categories')
  const { data: curCats } = await supabase.from('habit_categories').select('*'); const catMap = new Map<string, string>()
  for (const c of T.habit_categories || []) {
    const ex = (curCats || []).find((x: any) => x.name === c.name)
    if (ex) catMap.set(c.id, ex.id)
    else { const { data } = await supabase.from('habit_categories').insert({ ...strip(c, ['id']), user_id: uid }).select().single(); if (data) catMap.set(c.id, data.id) }
  }
  onProgress('Restoring habits')
  const { data: curHabits } = await supabase.from('habits').select('*'); const habitMap = new Map<string, string>()
  for (const h of T.habits || []) {
    const ex = (curHabits || []).find((x: any) => x.key === h.key)
    const body = { ...strip(h, ['id']), category_id: h.category_id ? catMap.get(h.category_id) ?? null : null }
    if (ex) { await supabase.from('habits').update({ ...body, key: undefined }).eq('id', ex.id); habitMap.set(h.id, ex.id) }
    else { const { data } = await supabase.from('habits').insert({ ...body, user_id: uid }).select().single(); if (data) habitMap.set(h.id, data.id) }
  }
  onProgress('Restoring settings')
  for (const k of ['user_settings', 'user_themes'] as const) {
    const r = (T[k] || [])[0]; if (!r) continue
    if (k === 'user_settings') await supabase.from('user_settings').update(strip(r, ['seeded'])).eq('user_id', uid)
    else await supabase.from('user_themes').update({ base: r.base, mode: r.mode, config: r.config }).eq('user_id', uid).eq('is_active', true)
  }
  const { data: curQ } = await supabase.from('quests').select('title'); const qset = new Set((curQ || []).map((q: any) => q.title))
  for (const q of T.quests || []) if (!qset.has(q.title)) await supabase.from('quests').insert({ ...strip(q, ['id']), user_id: uid })
  const { data: curA } = await supabase.from('achievements').select('code'); const aset = new Set((curA || []).map((a: any) => a.code))
  for (const a of T.achievements || []) if (!aset.has(a.code)) await supabase.from('achievements').insert({ ...strip(a, ['id']), user_id: uid })
  for (const l of T.levels || []) await supabase.rpc('set_level_title', { p_level: l.level, p_title: l.title })
  for (const r of T.reminders || []) await supabase.from('reminders').insert({ ...strip(r, ['id']), user_id: uid, habit_id: r.habit_id ? habitMap.get(r.habit_id) ?? null : null })

  const entries = (T.habit_entries || []).filter((e: any) => !e.deleted_at && habitMap.has(e.habit_id)).sort((a: any, b: any) => a.entry_date.localeCompare(b.entry_date))
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]; if (i % 10 === 0) onProgress(`Restoring entries ${i + 1}/${entries.length}`)
    const { error } = await supabase.rpc('set_habit_entry', { p_habit: habitMap.get(e.habit_id), p_date: e.entry_date, p_completed: e.completed, p_value: e.value, p_details: e.details || {}, p_today: e.entry_date })
    if (error) throw error
  }
  for (const s of T.daily_summaries || []) if (s.notes) await supabase.from('daily_summaries').update({ notes: s.notes }).eq('user_id', uid).eq('summary_date', s.summary_date)
  return entries.length
}
