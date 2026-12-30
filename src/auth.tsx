import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export type Role = 'student' | 'teacher' | 'admin' | 'psychologist' | 'career_advisor'
export interface Profile { id: string; role: Role; full_name: string; class_id: string | null }

const Ctx = createContext<{ profile: Profile | null; loading: boolean; signOut: () => void }>({ profile: null, loading: true, signOut: () => {} })
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const load = async (s: Session | null) => {
    if (!s) { setProfile(null); setLoading(false); return }
    const { data } = await supabase.from('profiles').select('id,role,full_name,class_id').eq('id', s.user.id).single()
    setProfile((data as Profile) || null); setLoading(false)
  }
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session))
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => { load(s) })
    return () => l.subscription.unsubscribe()
  }, [])
  return <Ctx.Provider value={{ profile, loading, signOut: () => supabase.auth.signOut() }}>{children}</Ctx.Provider>
}
