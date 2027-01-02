import { useGame } from '../context/GameContext'
import { Icon } from '../lib/icons'
import { frameStyle, frameUnlocked } from '../lib/rewards'
import { SignedImg } from './ui'

export function Avatar({ size = 64, frame = true, className = '' }: { size?: number; frame?: boolean; className?: string }) {
  const { profile, levelInfo } = useGame(); const a = profile?.avatar_url || ''
  const f = frame && profile && frameUnlocked(profile.avatar_frame, levelInfo.cur.level) ? profile.avatar_frame : 'none'
  const preset = a.startsWith('preset:') ? a.split(':') : null
  return <div className={`rounded-full overflow-hidden flex items-center justify-center font-bold text-white shrink-0 ${className}`} aria-hidden="true"
    style={{ width: size, height: size, fontSize: size * .4, background: preset ? preset[2] : 'rgb(var(--accent))', ...frameStyle(f) }}>
    {preset ? <Icon name={preset[1]} size={size * .5} color="#fff" /> : a ? <SignedImg path={a} className="w-full h-full object-cover" /> : (profile?.player_name || 'P')[0].toUpperCase()}</div>
}
