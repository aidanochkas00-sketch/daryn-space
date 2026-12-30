import { BrowserRouter, Routes, Route, Navigate, NavLink, Outlet } from 'react-router-dom'
import { AuthProvider, useAuth, Role } from './auth'
import Login from './pages/Login'
import { StudentList, Attempt, Result } from './pages/SynaqStudent'
import Teacher from './pages/SynaqTeacher'

const ALL: Role[] = ['student', 'teacher', 'admin', 'psychologist', 'career_advisor']
// Мәзір тек ыңғайлылық үшін; нақты қолжетімділікті дерекқордағы RLS шектейді.
const PL: { p: string; n: string; r: Role[] }[] = [
  { p: 'synaq', n: 'SYNAQ', r: ['student', 'teacher', 'admin'] },
  { p: 'sana', n: 'SANA', r: ['student', 'psychologist'] },
  { p: 'bagdar', n: 'BAGDAR', r: ['student', 'career_advisor', 'admin'] },
  { p: 'orleu', n: 'ORLEU', r: ['student', 'teacher', 'admin'] },
  { p: 'event', n: 'EVENT', r: ALL },
  { p: 'taldau', n: 'TALDAU', r: ['student', 'teacher', 'admin'] },
  { p: 'ustaz', n: 'USTAZ', r: ['teacher', 'admin'] },
  { p: 'senim', n: 'SENIM', r: ALL },
]
const RL: Record<Role, string> = { student: 'Оқушы', teacher: 'Педагог', admin: 'Әкімшілік', psychologist: 'Психолог', career_advisor: 'Кәсіби бағдар беруші' }

function Layout() {
  const { profile, loading, signOut } = useAuth()
  if (loading) return <p className="c">Жүктелуде…</p>
  if (!profile) return <Navigate to="/login" />
  return (<>
    <header className="hd"><b>DARYN SPACE</b>
      <nav>{PL.filter(x => x.r.includes(profile.role)).map(x => <NavLink key={x.p} to={'/' + x.p}>{x.n}</NavLink>)}</nav>
      <span>{profile.full_name || '—'} · {RL[profile.role]}</span><button onClick={signOut}>Шығу</button></header>
    <main className="c"><Outlet /></main></>)
}
function Guard({ roles, children }: { roles: Role[]; children: JSX.Element }) {
  const { profile } = useAuth()
  return profile && roles.includes(profile.role) ? children : <div className="card">Бұл бөлімге қолжетімділік жоқ.</div>
}
const Soon = ({ n }: { n: string }) => <div className="card"><h2>{n}</h2><p>Жақында іске қосылады</p></div>
function Synaq() { const { profile } = useAuth(); return profile?.role === 'student' ? <Outlet /> : <Teacher /> }

export default function App() {
  return (<AuthProvider><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    <Route element={<Layout />}>
      <Route index element={<Navigate to="/synaq" />} />
      <Route path="synaq" element={<Guard roles={['student', 'teacher', 'admin']}><Synaq /></Guard>}>
        <Route index element={<StudentList />} />
        <Route path="attempt/:id" element={<Attempt />} />
        <Route path="result/:id" element={<Result />} />
      </Route>
      {PL.filter(x => x.p !== 'synaq').map(x => <Route key={x.p} path={x.p} element={<Guard roles={x.r}><Soon n={x.n} /></Guard>} />)}
    </Route>
  </Routes></BrowserRouter></AuthProvider>)
}
