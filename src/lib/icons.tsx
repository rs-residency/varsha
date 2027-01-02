import { Star, Sunrise, Apple, Sandwich, Cookie, Soup, Dumbbell, HeartPulse, Cherry, Salad, Footprints, Utensils, Leaf, Droplets, Moon, BookOpen, Brain, Bike, Flame, Pill, Coffee,
  GlassWater, Timer, Target, Music, Sparkles, Smile, Zap, Trophy, Sword, Shield, Crown, Rocket, Heart, Gem, Medal, Award, type LucideIcon } from 'lucide-react'
// Explicit imports (not the whole icon set) keep the first load small and fast on mobile.
const MAP: Record<string, LucideIcon> = { star: Star, sunrise: Sunrise, apple: Apple, sandwich: Sandwich, cookie: Cookie, soup: Soup, dumbbell: Dumbbell, 'heart-pulse': HeartPulse, cherry: Cherry, salad: Salad,
  footprints: Footprints, utensils: Utensils, leaf: Leaf, droplets: Droplets, moon: Moon, 'book-open': BookOpen, brain: Brain, bike: Bike, flame: Flame, pill: Pill, coffee: Coffee, 'glass-water': GlassWater,
  timer: Timer, target: Target, music: Music, sparkles: Sparkles, smile: Smile, zap: Zap, trophy: Trophy, sword: Sword, shield: Shield, crown: Crown, rocket: Rocket, heart: Heart, gem: Gem, medal: Medal, award: Award,
  'biceps-flexed': Dumbbell }
export function Icon({ name, size = 20, className = '', color }: { name?: string | null; size?: number; className?: string; color?: string }) {
  const C = (name && MAP[name]) || Star
  return <C size={size} className={className} color={color} strokeWidth={1.9} />
}
export const ICON_CHOICES = ['sunrise', 'apple', 'sandwich', 'cookie', 'soup', 'dumbbell', 'heart-pulse', 'cherry', 'salad', 'footprints', 'utensils', 'leaf', 'droplets', 'moon', 'book-open', 'brain', 'bike',
  'flame', 'pill', 'coffee', 'glass-water', 'timer', 'target', 'music', 'sparkles', 'smile', 'zap', 'trophy']
