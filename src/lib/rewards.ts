import type { CSSProperties } from 'react'
export const FRAMES = [
  { id: 'none', name: 'Plain', level: 1 }, { id: 'glow', name: 'Glow ring', level: 2 }, { id: 'gold', name: 'Gold ring', level: 4 },
  { id: 'aurora', name: 'Aurora', level: 6 }, { id: 'prism', name: 'Prism', level: 8 }, { id: 'legend', name: 'Legendary', level: 10 },
]
const SHADOW: Record<string, string> = {
  none: '0 0 0 3px rgb(255 255 255 / .25)',
  glow: '0 0 0 3px rgb(var(--accent)), 0 0 26px rgb(var(--accent) / .75)',
  gold: '0 0 0 3px #ffd60a, 0 0 30px rgba(255,214,10,.6)',
  aurora: '0 0 0 3px #30d158, 0 0 0 6px rgba(90,200,250,.5), 0 0 38px rgba(191,90,242,.7)',
  prism: '0 0 0 3px #ff453a, 0 0 0 6px #ffd60a, 0 0 0 9px #30d158, 0 0 0 12px rgba(10,132,255,.6), 0 0 44px rgba(191,90,242,.8)',
  legend: '0 0 0 3px #fff3b0, 0 0 0 6px #ffd60a, 0 0 0 9px rgba(255,159,10,.6), 0 0 54px rgba(255,159,10,.9)',
}
export const frameStyle = (id: string): CSSProperties => ({ boxShadow: SHADOW[id] || SHADOW.none })
export const frameUnlocked = (id: string, level: number) => (FRAMES.find(f => f.id === id)?.level ?? 99) <= level
export const rewardsBetween = (from: number, to: number) => FRAMES.filter(f => f.level > from && f.level <= to).map(f => `Avatar frame unlocked: ${f.name}`)
export const PRESET_ICONS = ['sword', 'shield', 'crown', 'flame', 'rocket', 'zap', 'dumbbell', 'heart', 'star', 'moon', 'leaf', 'gem']
export const PRESET_COLORS = ['#0A84FF', '#5e5ce6', '#bf5af2', '#ff375f', '#ff9f0a', '#30d158', '#64d2ff', '#ffd60a']
