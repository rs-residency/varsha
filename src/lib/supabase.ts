import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const configured = Boolean(url && key)
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

/** PostgREST caps responses at 1000 rows; page through until exhausted. */
export async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999)
    if (error) throw error
    out.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return out
}

export async function uploadImage(uid: string, folder: string, file: File): Promise<string> {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${uid}/${folder}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('lifequest').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}
const signedCache = new Map<string, { url: string; exp: number }>()
export async function signedUrl(path: string): Promise<string | null> {
  const hit = signedCache.get(path)
  if (hit && hit.exp > Date.now()) return hit.url
  const { data } = await supabase.storage.from('lifequest').createSignedUrl(path, 3600)
  if (!data) return null
  signedCache.set(path, { url: data.signedUrl, exp: Date.now() + 3300_000 })
  return data.signedUrl
}
