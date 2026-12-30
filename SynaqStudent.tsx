import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { supabase } from '../supabase'

export function StudentList() {
  const nav = useNavigate()
  const [tests, setTests] = useState<any[]>([]); const [att, setAtt] = useState<any[]>([]); const [err, setErr] = useState(''); const [ok, setOk] = useState(false)
  useEffect(() => { (async () => {
    // RLS: оқушы тек өзіне/сыныбына тағайындалған, жарияланған тесттерді көреді
    const t = await supabase.from('tests').select('id,title,duration_min,attempts_allowed,closes_at').eq('kind', 'synaq').order('created_at', { ascending: false })
    const a = await supabase.from('test_attempts').select('id,test_id,status,deadline')
    setTests(t.data || []); setAtt(a.data || []); setOk(true)
  })() }, [])
  const start = async (id: string) => {
    const { data, error } = await supabase.rpc('start_attempt', { p_test: id })
    if (error) return setErr(error.message)
    nav('/synaq/attempt/' + data)
  }
  return (<div><h2>SYNAQ · Маған тағайындалған тесттер</h2>{err && <div className="err">{err}</div>}
    {ok && !tests.length && <div className="card">Қазір тағайындалған тест жоқ.</div>}
    {tests.map(t => { const mine = att.filter(a => a.test_id === t.id); const open = mine.find(a => a.status === 'in_progress' && new Date(a.deadline) > new Date())
      return (<div className="card row" key={t.id}><div><b>{t.title}</b><small>{t.duration_min} мин · әрекет {mine.length}/{t.attempts_allowed}</small></div>
        <div className="gap">{mine.filter(a => a.status === 'finished').map((a, i) => <Link key={a.id} to={'/synaq/result/' + a.id}>Нәтиже {i + 1}</Link>)}
        {(open || mine.length < t.attempts_allowed) && <button onClick={() => start(t.id)}>{open ? 'Жалғастыру' : 'Бастау'}</button>}</div></div>) })}</div>)
}

export function Attempt() {
  const { id } = useParams(); const nav = useNavigate()
  const [qs, setQs] = useState<any[]>([]); const [ans, setAns] = useState<Record<string, any>>({}); const [i, setI] = useState(0)
  const [left, setLeft] = useState(0); const [err, setErr] = useState(''); const [ask, setAsk] = useState(false)
  const dl = useRef(0); const done = useRef(false)
  useEffect(() => { (async () => {
    const a = await supabase.from('test_attempts').select('deadline,status').eq('id', id).single()
    if (!a.data || a.data.status !== 'in_progress') { nav('/synaq/result/' + id, { replace: true }); return }
    dl.current = new Date(a.data.deadline).getTime()
    const q = await supabase.rpc('get_attempt_questions', { p_attempt: id }); setQs(q.data || [])
    const s = await supabase.from('student_answers').select('question_id,answer').eq('attempt_id', id)   // қалпына келтіру
    setAns(Object.fromEntries((s.data || []).map((r: any) => [r.question_id, r.answer])))
  })() }, [id])
  const finish = async () => {
    if (done.current) return; done.current = true
    const { error } = await supabase.rpc('finish_attempt', { p_attempt: id })
    if (error) { done.current = false; return setErr(error.message) }
    nav('/synaq/result/' + id, { replace: true })
  }
  useEffect(() => { const t = setInterval(() => { if (!dl.current) return; const l = dl.current - Date.now(); setLeft(l); if (l <= 0) finish() }, 1000); return () => clearInterval(t) }, [])
  const save = (qid: string, v: any) => supabase.rpc('save_answer', { p_attempt: id, p_question: qid, p_answer: v }).then(({ error }) => { if (error) setErr('Жауап сақталмады: ' + error.message) })
  const set = (qid: string, v: any, now = true) => { setAns(p => ({ ...p, [qid]: v })); if (now) save(qid, v) }
  if (!qs.length) return <div className="card">Жүктелуде…</div>
  const q = qs[i]; const a = ans[q.question_id]; const m = Math.max(0, Math.floor(left / 60000)); const s = Math.max(0, Math.floor(left % 60000 / 1000))
  const answered = (k: any) => { const v = ans[k.question_id]; return v !== undefined && v !== '' && !(Array.isArray(v) && !v.length) }
  return (<div className="card"><div className="row"><b>Сұрақ {i + 1} / {qs.length}</b><b>⏱ {m}:{String(s).padStart(2, '0')}</b></div>
    <div className="bar"><i style={{ width: qs.filter(answered).length / qs.length * 100 + '%' }} /></div>
    <div className="nav">{qs.map((k, n) => <button key={k.question_id} className={n === i ? 'cur' : answered(k) ? 'ans' : ''} onClick={() => setI(n)}>{n + 1}</button>)}</div>
    <p className="q">{q.text}</p>
    {q.type === 'single' && (q.options || []).map((o: string, n: number) => <label className="opt" key={n}><input type="radio" checked={a === n} onChange={() => set(q.question_id, n)} />{o}</label>)}
    {q.type === 'multi' && (q.options || []).map((o: string, n: number) => <label className="opt" key={n}><input type="checkbox" checked={(a || []).includes(n)} onChange={e => { const c: number[] = a || []; set(q.question_id, e.target.checked ? [...c, n] : c.filter(x => x !== n)) }} />{o}</label>)}
    {q.type === 'tf' && [true, false].map(v => <label className="opt" key={String(v)}><input type="radio" checked={a === v} onChange={() => set(q.question_id, v)} />{v ? 'Дұрыс' : 'Бұрыс'}</label>)}
    {(q.type === 'num' || q.type === 'text') && <input className="opt" value={a ?? ''} placeholder="Жауабыңыз" onChange={e => set(q.question_id, e.target.value, false)} onBlur={e => save(q.question_id, e.target.value)} />}
    {err && <div className="err">{err}</div>}
    <div className="row"><div className="gap"><button className="sec" disabled={!i} onClick={() => setI(i - 1)}>←</button><button className="sec" disabled={i === qs.length - 1} onClick={() => setI(i + 1)}>→</button></div>
      <button onClick={() => setAsk(true)}>Тестті аяқтау</button></div>
    {ask && <div className="modal"><div className="card"><p>Жауапсыз: {qs.filter(k => !answered(k)).length}. Тестті аяқтайсыз ба?</p><div className="gap"><button className="sec" onClick={() => setAsk(false)}>Жоқ</button><button onClick={finish}>Иә</button></div></div></div>}</div>)
}

const fmt = (opts: any[] | null, v: any) => v === null || v === undefined ? '—' : typeof v === 'boolean' ? (v ? 'Дұрыс' : 'Бұрыс') : Array.isArray(v) ? v.map(x => opts?.[x] ?? x).join('; ') : typeof v === 'number' && opts ? (opts[v] ?? v) : String(v)
export function Result() {
  const { id } = useParams(); const [r, setR] = useState<any>(null); const [rev, setRev] = useState<any[]>([]); const [load, setLoad] = useState(true)
  useEffect(() => { (async () => {
    const a = await supabase.from('test_results').select('score,max_score,pct,details').eq('attempt_id', id).maybeSingle()
    const b = await supabase.rpc('get_review', { p_attempt: id })   // дұрыс жауаптар тек уақыты келгенде қайтады
    setR(a.data); setRev(b.data || []); setLoad(false)
  })() }, [id])
  if (load) return <div className="card">Жүктелуде…</div>
  if (!r) return <div className="card">Нәтиже табылмады. <Link to="/synaq">Тесттер</Link></div>
  const ok = (r.details || []).filter((d: any) => d.ok).length
  return (<div><Link to="/synaq">← Тесттер</Link><div className="card"><h2>Нәтиже</h2>
    <div className="kpis"><div><b>{r.score}/{r.max_score}</b>Балл</div><div><b>{r.pct}%</b>Орындалу</div><div><b>{ok} / {(r.details || []).length - ok}</b>Дұрыс / бұрыс</div></div></div>
    <div className="card"><h3>Қателерді талдау</h3>
      {rev.length ? rev.map((x, n) => <div className="qi" key={x.question_id}><b>{n + 1}. {x.text}</b><small>Сіздің жауабыңыз: {fmt(x.options, x.your_answer)}</small><small className="okc">Дұрыс жауап: {fmt(x.options, x.correct_answer)}</small>{x.explanation && <small>{x.explanation}</small>}</div>)
        : <p>Дұрыс жауаптар педагог белгілеген уақытта жарияланады.</p>}</div></div>)
}
