import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Glass, Label, Backdrop } from '../components/ui'
import { useAuth } from '../context/AuthContext'

export default function AuthPage() {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in'); const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null); const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    if (mode === 'in') { const { error } = await supabase.auth.signInWithPassword({ email, password: pw }); if (error) setMsg({ ok: false, t: error.message }) }
    else if (mode === 'up') {
      const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { data: { player_name: name || undefined }, emailRedirectTo: location.origin } })
      if (error) setMsg({ ok: false, t: /database error|closed/i.test(error.message) ? 'Registration is closed. This LifeQuest already has an owner.' : error.message })
      else if (!data.session) setMsg({ ok: true, t: 'Check your email to confirm your account, then sign in.' })
    } else { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin }); setMsg(error ? { ok: false, t: error.message } : { ok: true, t: 'Password reset link sent. Check your email.' }) }
    setBusy(false)
  }
  return <div className="min-h-[100dvh] flex items-center justify-center p-5"><Backdrop /><Glass className="relative z-10 w-full max-w-sm p-7">
    <div className="relative z-10"><div className="w-14 h-14 rounded-2xl mb-4 flex items-center justify-center text-2xl font-black text-white" style={{ background: 'linear-gradient(135deg,#5ac8fa,#5e5ce6)' }}>L</div>
      <h1 className="text-3xl font-bold tracking-tight">LifeQuest</h1><p className="muted mb-6">Level up your life. One quest at a time.</p>
      <form onSubmit={submit} className="grid gap-3">
        {mode === 'up' && <div><Label>Player name</Label><input className="field" value={name} onChange={e => setName(e.target.value)} autoComplete="nickname" /></div>}
        <div><Label>Email</Label><input className="field" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></div>
        {mode !== 'forgot' && <div><Label>Password</Label><input className="field" type="password" required minLength={8} value={pw} onChange={e => setPw(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></div>}
        {msg && <p role="alert" className="text-sm" style={{ color: msg.ok ? '#30d158' : '#ff6961' }}>{msg.t}</p>}
        <button className="btn btn-primary" disabled={busy}>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
        {mode !== 'forgot' && <button type="button" className="btn" onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}>Continue with Google</button>}
      </form>
      <div className="flex justify-between text-sm mt-4 muted">
        <button className="underline" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }}>{mode === 'in' ? 'Create account' : 'Back to sign in'}</button>
        {mode === 'in' && <button className="underline" onClick={() => { setMode('forgot'); setMsg(null) }}>Forgot password?</button>}</div></div></Glass></div>
}

export function ResetPassword() {
  const { clearRecovery } = useAuth(); const [pw, setPw] = useState(''); const [msg, setMsg] = useState('')
  return <div className="min-h-[100dvh] flex items-center justify-center p-5"><Backdrop /><Glass className="relative z-10 w-full max-w-sm p-7"><form className="relative z-10 grid gap-3" onSubmit={async e => {
    e.preventDefault(); const { error } = await supabase.auth.updateUser({ password: pw }); if (error) setMsg(error.message); else clearRecovery() }}>
    <h1 className="text-2xl font-bold">Choose a new password</h1><input className="field" type="password" minLength={8} required value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" aria-label="New password" />
    {msg && <p role="alert" className="text-sm text-red-400">{msg}</p>}<button className="btn btn-primary">Save password</button></form></Glass></div>
}
