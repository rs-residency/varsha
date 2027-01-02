import { createContext, useCallback, useContext, useMemo, useRef, useState, ReactNode } from 'react'

export interface Toast { id: number; kind: 'xp' | 'achievement' | 'streak' | 'error' | 'info'; text: string }
export interface LevelUpInfo { level: number; title: string; xpGained: number; rewards: string[] }
interface FB { toasts: Toast[]; levelUp: LevelUpInfo | null; toast: (k: Toast['kind'], t: string) => void; showLevelUp: (i: LevelUpInfo) => void; dismissLevelUp: () => void }
const C = createContext<FB>(null as any)
export const useFeedback = () => useContext(C)

/** Toasts and the level-up overlay live apart from game data, so showing one never re-renders the whole app. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]); const [levelUp, setLevelUp] = useState<LevelUpInfo | null>(null); const seq = useRef(0)
  const toast = useCallback((kind: Toast['kind'], text: string) => {
    const id = ++seq.current; setToasts(t => [...t.slice(-2), { id, kind, text }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200)
  }, [])
  const showLevelUp = useCallback((i: LevelUpInfo) => setLevelUp(i), []); const dismissLevelUp = useCallback(() => setLevelUp(null), [])
  const v = useMemo(() => ({ toasts, levelUp, toast, showLevelUp, dismissLevelUp }), [toasts, levelUp, toast, showLevelUp, dismissLevelUp])
  return <C.Provider value={v}>{children}</C.Provider>
}
