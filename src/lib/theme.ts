import type { ThemeConfig, ThemeRow } from './types'
interface Palette { bg: [string, string, string] }
export interface ThemeDef { id: string; name: string; accent: string; force?: 'dark' | 'light'; dark: Palette; light: Palette }
export const THEMES: ThemeDef[] = [
  { id: 'apple-liquid-glass', name: 'Apple Liquid Glass', accent: '#0A84FF', dark: { bg: ['#0b1226', '#1b2a52', '#3b2a6b'] }, light: { bg: ['#dfe9ff', '#f3ebff', '#ffe9f1'] } },
  { id: 'midnight-glass', name: 'Midnight Glass', accent: '#7c8cff', force: 'dark', dark: { bg: ['#05060f', '#0c1030', '#171046'] }, light: { bg: ['#05060f', '#0c1030', '#171046'] } },
  { id: 'arctic-white', name: 'Arctic White', accent: '#1d7af3', force: 'light', dark: { bg: ['#f4f8ff', '#e8f0fb', '#f7fbff'] }, light: { bg: ['#f4f8ff', '#e8f0fb', '#f7fbff'] } },
  { id: 'ocean-blue', name: 'Ocean Blue', accent: '#22b8e6', dark: { bg: ['#021a2b', '#04395e', '#0a6a8a'] }, light: { bg: ['#d8f1ff', '#bfe6fb', '#e6f7ff'] } },
  { id: 'emerald-glass', name: 'Emerald Glass', accent: '#30d18c', dark: { bg: ['#03140e', '#07392a', '#0f5a3e'] }, light: { bg: ['#dcfbe9', '#c6f3dc', '#effff6'] } },
  { id: 'lavender-glass', name: 'Lavender Glass', accent: '#a78bfa', dark: { bg: ['#140c26', '#2b1a52', '#4a2a7a'] }, light: { bg: ['#efe7ff', '#f8e8ff', '#e9eeff'] } },
  { id: 'sunset-glass', name: 'Sunset Glass', accent: '#ff7a45', dark: { bg: ['#1e0b14', '#5a1c2e', '#a8432c'] }, light: { bg: ['#ffe6d6', '#ffd6e3', '#fff1d1'] } },
  { id: 'cyberpunk', name: 'Cyberpunk', accent: '#ff2bd6', force: 'dark', dark: { bg: ['#07020f', '#1a0533', '#002a3a'] }, light: { bg: ['#07020f', '#1a0533', '#002a3a'] } },
  { id: 'minimal-dark', name: 'Minimal Dark', accent: '#e5e7eb', force: 'dark', dark: { bg: ['#0a0a0a', '#101010', '#161616'] }, light: { bg: ['#0a0a0a', '#101010', '#161616'] } },
  { id: 'minimal-light', name: 'Minimal Light', accent: '#111827', force: 'light', dark: { bg: ['#fafafa', '#f4f4f5', '#ffffff'] }, light: { bg: ['#fafafa', '#f4f4f5', '#ffffff'] } },
  { id: 'custom', name: 'Custom Theme', accent: '#0A84FF', dark: { bg: ['#0b1226', '#1b2a52', '#3b2a6b'] }, light: { bg: ['#dfe9ff', '#f3ebff', '#ffe9f1'] } },
]
export const FONTS: Record<string, string> = {
  system: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, system-ui, sans-serif`,
  rounded: `ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif`,
  serif: `"New York", "Iowan Old Style", Georgia, serif`,
  mono: `ui-monospace, "SF Mono", Menlo, Consolas, monospace`,
}
export const DEFAULT_CONFIG: Required<Omit<ThemeConfig, 'accent' | 'bg'>> = { blur: 28, transparency: 1, radius: 28, border: 1, shadow: 1, font: 'system', fontSize: 16, speed: 1, particles: true, levelup: 'burst', columns: 2, compact: false, volume: 1, mutedSounds: [] }
const rgb = (hex: string) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}` }
const hsl = (hex: string) => { const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16); let r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const l = (mx + mn) / 2; let h = 0, sat = 0
  if (mx !== mn) { const d = mx - mn; sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60 } return { h, s: sat, l } }
const fromHsl = (h: number, s: number, l: number) => { h = ((h % 360) + 360) % 360; const a = s * Math.min(l, 1 - l); const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))) }; return `${f(0)} ${f(8)} ${f(4)}` }
const lum = (hex: string) => { const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 }
export const resolveScheme = (t: ThemeRow | null, def?: ThemeDef): 'dark' | 'light' =>
  def?.force ?? (t?.mode === 'system' || !t ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t.mode)

export function applyTheme(t: ThemeRow | null, profileAccent?: string | null, bgUrl?: string | null) {
  const def = THEMES.find(x => x.id === t?.base) || THEMES[0]
  const scheme = resolveScheme(t, def); const c = { ...DEFAULT_CONFIG, ...(t?.config || {}) }
  const pal = { ...def[scheme] }; const dark = scheme === 'dark'
  if (def.id === 'custom' && c.bg) { const b = c.bg.split(','); if (b.length === 3) pal.bg = b as [string, string, string] }
  const accent = t?.config?.accent || (t?.base === 'apple-liquid-glass' && profileAccent) || def.accent
  const r = document.documentElement; const s = r.style
  const hh = hsl(accent); s.setProperty('--gold-ink', dark ? '255 214 10' : '160 96 0'); s.setProperty('--accent', rgb(accent)); s.setProperty('--accent2', hh.s < .12 ? fromHsl(hh.h, 0, Math.min(.85, hh.l + .12)) : fromHsl(hh.h - 26, Math.max(.65, hh.s), Math.min(.62, hh.l + .05))); s.setProperty('--accent3', hh.s < .12 ? fromHsl(hh.h, 0, .5) : fromHsl(hh.h + 50, Math.max(.6, hh.s), .6)); s.setProperty('--on-accent', lum(accent) > .62 ? '17 24 39' : '255 255 255'); s.setProperty('--ink', dark ? '245 247 255' : '17 24 39')
  s.setProperty('--muted', dark ? '255 255 255 / 0.62' : '17 24 39 / 0.62')
  s.setProperty('--glass-rgb', dark ? '255 255 255' : '255 255 255')
  s.setProperty('--glass-a', String(Math.min(0.95, (dark ? 0.075 : 0.5) * c.transparency)))
  s.setProperty('--border-rgb', dark ? '255 255 255' : '17 24 39'); s.setProperty('--border-a', String(Math.min(1, (dark ? 0.2 : 0.11) * c.border)))
  s.setProperty('--shine', String(Math.min(1, (dark ? 0.28 : 0.85) * c.border)))
  s.setProperty('--shadow-a', String((dark ? 0.45 : 0.14) * c.shadow))
  s.setProperty('--blur', `${c.blur}px`); s.setProperty('--radius', `${c.radius}px`)
  s.setProperty('--font', FONTS[c.font] || FONTS.system); s.setProperty('--fs', `${c.fontSize}px`)
  s.setProperty('--speed', String(c.speed)); s.setProperty('--bg1', pal.bg[0]); s.setProperty('--bg2', pal.bg[1]); s.setProperty('--bg3', pal.bg[2])
  s.setProperty('--bg-img', bgUrl ? `url(${bgUrl})` : 'none')
  s.setProperty('--orbs', c.particles ? '1' : '0')
  r.dataset.scheme = scheme; r.style.colorScheme = scheme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', pal.bg[0])
}
