import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

export default function Login() {
  const { profile } = useAuth()
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  if (profile) return <Navigate to="/" />
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw })
    if (error) setErr('Логин немесе құпиясөз қате'); setBusy(false)
  }
  return (<div className="login"><form className="card" onSubmit={go}>
    <h1>DARYN SPACE</h1><p>Білімнің шексіз кеңістігі</p>
    <input type="email" placeholder="Email / логин" value={email} onChange={e => setEmail(e.target.value)} required />
    <input type="password" placeholder="Құпиясөз" value={pw} onChange={e => setPw(e.target.value)} required />
    {err && <div className="err">{err}</div>}
    <button disabled={busy}>Кіру</button>
    <small>Аккаунтты мектеп әкімшілігі жасайды.</small></form></div>)
}
