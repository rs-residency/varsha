import type { Habit, Reminder } from './types'
export const notifSupported = () => 'Notification' in window
export async function askPermission() { return notifSupported() ? Notification.requestPermission() : 'denied' as NotificationPermission }
const fired = () => { try { return JSON.parse(localStorage.getItem('lq-fired') || '{}') } catch { return {} } }
/** Fires due reminders while the app is open. (Closed-app push needs a push server, out of scope.) */
export function checkReminders(reminders: Reminder[], habits: Habit[], isDone: (habitId: string) => boolean) {
  if (!notifSupported() || Notification.permission !== 'granted') return
  const now = new Date(); const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const day = now.toDateString(); const f = fired()
  for (const r of reminders) {
    if (!r.enabled || r.remind_time.slice(0, 5) !== hm || !r.days.includes(now.getDay())) continue
    const key = `${r.id}|${day}|${hm}`; if (f[key]) continue
    if (r.habit_id && isDone(r.habit_id)) continue
    const h = habits.find(x => x.id === r.habit_id)
    new Notification('LifeQuest', { body: h ? `Time for your quest: ${h.name}` : 'Time to check your daily quests', icon: '/favicon.svg' })
    f[key] = 1; localStorage.setItem('lq-fired', JSON.stringify(Object.fromEntries(Object.entries(f).slice(-200))))
  }
}
