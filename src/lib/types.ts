export interface Habit { id: string; category_id: string | null; name: string; key: string; icon: string | null; color: string | null
  tracking_type: 'boolean' | 'numeric' | 'duration' | 'choice'; target_value: number | null; xp_reward: number; frequency: any
  sort_order: number; archived_at: string | null; rest_exempt: boolean; created_at?: string }
export interface Category { id: string; name: string; icon: string | null; color: string | null; sort_order: number }
export interface Entry { id: string; habit_id: string; entry_date: string; habit_name_snapshot: string; completed: boolean
  value: number | null; completed_at: string | null; details: any; xp_snapshot: number; deleted_at: string | null }
export interface Summary { summary_date: string; completion_pct: number; xp_earned: number; rank: string | null
  quests_completed: number; quests_total: number; notes: string | null }
export interface Level { level: number; xp_required: number; title: string }
export interface Stats { total_xp: number; current_level: number; current_streak: number; longest_streak: number }
export interface Achievement { id: string; code: string; name: string; description: string | null; category: string
  icon: string | null; hidden: boolean; rule: any; xp_reward: number }
export interface Unlocked { achievement_id: string; unlocked_at: string }
export interface Quest { id: string; title: string; description: string | null; period: 'daily' | 'weekly' | 'monthly' | 'custom'
  difficulty: string; rule: any; xp_reward: number; active: boolean }
export interface QProgress { id: string; quest_id: string; period_start: string; period_end: string; progress: number
  completed_at: string | null; claimed_at: string | null }
export interface XpTx { id: string; amount: number; reason: string; source_type: string; created_at: string; entry_date: string | null }
export interface Profile { id: string; player_name: string; avatar_url: string | null; custom_title: string | null
  accent_color: string | null; avatar_frame: string; background_url: string | null; created_at: string }
export interface Settings { animations_enabled: boolean; sounds_enabled: boolean; haptics_enabled: boolean; level_growth: number
  rank_thresholds: { S: number; A: number; B: number; C: number }; rest_days: number[]; dashboard_layout: DashItem[]
  streak_min_pct: number; results_hour: number; streak_rewards: Record<string, number>; seeded: boolean }
export interface DashItem { id: string; hidden?: boolean; wide?: boolean; span?: number }
export interface ThemeRow { id: string; base: string; mode: 'light' | 'dark' | 'system'; config: ThemeConfig }
export interface ThemeConfig { accent?: string; blur?: number; transparency?: number; radius?: number; border?: number; shadow?: number
  font?: string; fontSize?: number; speed?: number; particles?: boolean; levelup?: 'burst' | 'rain' | 'minimal'; bg?: string
  columns?: 1 | 2 | 3; compact?: boolean; volume?: number; mutedSounds?: string[] }
export interface Reminder { id: string; habit_id: string | null; remind_time: string; days: number[]; enabled: boolean }
