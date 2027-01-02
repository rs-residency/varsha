// Synthesised game sounds (WebAudio): no audio assets to ship or license.
let ctx: AudioContext | null = null
export const flags = { sounds: true, haptics: true, volume: 1, muted: new Set<string>() }
export const SOUND_NAMES = { click: 'Button taps', complete: 'Quest completion', xp: 'XP reward', levelup: 'Level up', achievement: 'Achievement unlock' } as const
function tone(freq: number, dur: number, at = 0, type: OscillatorType = 'sine', vol = 0.08) {
  try {
    ctx = ctx || new (window.AudioContext || (window as any).webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
    const t = ctx.currentTime + at, v = Math.max(0.0002, vol * flags.volume)
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05)
  } catch { /* audio unavailable */ }
}
const buzz = (p: number | number[]) => { if (flags.haptics && 'vibrate' in navigator) navigator.vibrate(p) }
const play = (name: keyof typeof SOUND_NAMES, f: () => void) => () => { if (flags.sounds && !flags.muted.has(name)) f() }
export const sfx = {
  click: play('click', () => { tone(520, 0.05, 0, 'triangle', 0.04) }),
  complete: play('complete', () => { tone(523, 0.12); tone(784, 0.2, 0.09) }),
  xp: play('xp', () => { tone(988, 0.08, 0, 'triangle'); tone(1319, 0.14, 0.07, 'triangle') }),
  levelup: play('levelup', () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, i * 0.11, 'triangle', 0.09)) }),
  achievement: play('achievement', () => { tone(659, 0.15, 0, 'square', 0.05); tone(880, 0.15, 0.12, 'square', 0.05); tone(1175, 0.3, 0.24, 'square', 0.05) }),
  haptic: (p: number | number[] = 20) => buzz(p),
}
