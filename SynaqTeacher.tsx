import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

const Q0 = { subject_id: '', grade: 8, quarter: 1, topic: '', objective_code: '', difficulty: 2, type: 'single', text: '', opts: '', ans: '', max_score: 1, explanation: '' }
const TYPES: Record<string, string> = { single: 'Бір дұрыс жауап', multi: 'Бірнеше дұрыс жауап', tf: 'Дұрыс / бұрыс', num: 'Сандық', text: 'Қысқа мәтін' }
const HINT: Record<string, string> = { single: 'Дұрыс нұсқа нөмірі: 2', multi: 'Нөмірлер: 1,3', tf: 'true немесе false', num: 'Сан: 12.5', text: 'Дұрыс мәтін' }

export default function Teacher() {
  const [tab, setTab] = useState<'bank' | 'tests'>('bank'); const [msg, setMsg] = useState('')
  const [subjects, setSubjects] = useState<any[]>([]); const [classes, setClasses] = useState<any[]>([]); const [qs, setQs] = useState<any[]>([]); const [tests, setTests] = useState<any[]>([])
  const [f, setF] = useState<any>(Q0); const [sel, setSel] = useState<string[]>([]); const [cls, setCls] = useState<Record<string, string>>({}); const [res, setRes] = useState<Record<string, any[]>>({})
  const [tf, setTf] = useState<any>({ title: '', duration_min: 30, attempts_allowed: 1, shuffle: true, show_key_after: '' })
  const load = async () => {
    const [s, c, q, t] = await Promise.all([
      supabase.from('subjects').select('*').order('name'), supabase.from('classes').select('*').order('name'),
      supabase.from('question_bank').select('id,text,topic,type,grade,quarter').eq('kind', 'synaq').order('created_at', { ascending: false }),
      supabase.from('tests').select('id,title,published,duration_min').eq('kind', 'synaq').order('created_at', { ascending: false })])
    setSubjects(s.data || []); setClasses(c.data || []); setQs(q.data || []); setTests(t.data || [])
  }
  useEffect(() => { load() }, [])
  const say = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 4000) }

  const addQ = async (e: React.FormEvent) => {
    e.preventDefault()
    const o = f.opts.split('\n').map((x: string) => x.trim()).filter(Boolean); let key: any
    if (f.type === 'single' || f.type === 'multi') {
      const ix = f.ans.split(',').map((x: string) => Number(x.trim()) - 1)
      if (o.length < 2 || !ix.every((n: number) => Number.isInteger(n) && n >= 0 && n < o.length) || (f.type === 'single' && ix.length !== 1)) return say('Нұсқалар мен дұрыс жауапты тексеріңіз')
      key = f.type === 'single' ? ix[0] : ix
    } else if (f.type === 'tf') { if (!['true', 'false'].includes(f.ans.trim())) return say('Жауап: true немесе false'); key = f.ans.trim() === 'true' }
    else if (f.type === 'num') { if (isNaN(Number(f.ans.replace(',', '.')))) return say('Жауап сан болуы керек'); key = f.ans.trim() } else key = f.ans.trim()
    const { opts, ans, ...row } = f
    const { data, error } = await supabase.from('question_bank').insert({ ...row, subject_id: f.subject_id || null, kind: 'synaq', options: (f.type === 'single' || f.type === 'multi') ? o : null }).select('id').single()
    if (error) return say(error.message)
    const k = await supabase.from('question_keys').insert({ question_id: data.id, answer: key })
    if (k.error) { await supabase.from('question_bank').delete().eq('id', data.id); return say(k.error.message) }
    setF({ ...Q0, subject_id: f.subject_id }); say('Сұрақ қосылды'); load()
  }
  const addTest = async (e: React.FormEvent) => {
    e.preventDefault(); if (!sel.length) return say('Кемінде бір сұрақ таңдаңыз')
    const { data, error } = await supabase.from('tests').insert({ kind: 'synaq', title: tf.title, duration_min: tf.duration_min, attempts_allowed: tf.attempts_allowed, shuffle: tf.shuffle, show_key_after: tf.show_key_after ? new Date(tf.show_key_after).toISOString() : null }).select('id').single()
    if (error) return say(error.message)
    const r = await supabase.from('test_questions').insert(sel.map((id, n) => ({ test_id: data.id, question_id: id, position: n + 1 })))
    if (r.error) return say(r.error.message)
    setSel([]); setTf({ ...tf, title: '' }); say('Тест жасалды. Енді сыныпқа тағайындап, жариялаңыз'); load()
  }
  const assign = async (tid: string) => { if (!cls[tid]) return say('Сыныпты таңдаңыз'); const { error } = await supabase.from('test_assignments').insert({ test_id: tid, class_id: cls[tid] }); say(error ? error.message : 'Тағайындалды') }
  const publish = async (t: any) => { const { error } = await supabase.from('tests').update({ published: !t.published }).eq('id', t.id); if (error) say(error.message); load() }
  const results = async (tid: string) => {
    const { data } = await supabase.from('v_results').select('student_id,score,max_score,pct').eq('test_id', tid)
    const ids = [...new Set((data || []).map((x: any) => x.student_id))]
    const p = ids.length ? await supabase.from('profiles').select('id,full_name,student_code').in('id', ids) : { data: [] as any[] }
    const nm = Object.fromEntries((p.data || []).map((x: any) => [x.id, x.full_name || x.student_code]))
    setRes({ ...res, [tid]: (data || []).map((x: any) => ({ ...x, name: nm[x.student_id] })) })
  }
  return (<div><h2>SYNAQ · Педагог</h2>{msg && <div className="toast">{msg}</div>}
    <div className="tabs"><button className={tab === 'bank' ? 'cur' : ''} onClick={() => setTab('bank')}>Сұрақтар банкі</button><button className={tab === 'tests' ? 'cur' : ''} onClick={() => setTab('tests')}>Тесттер</button></div>
    {tab === 'bank' && <div className="two"><form className="card f" onSubmit={addQ}><h3>Жаңа сұрақ</h3>
      <select value={f.subject_id} onChange={e => setF({ ...f, subject_id: e.target.value })} required><option value="">Пән</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <div className="r2"><input type="number" min={7} max={11} value={f.grade} onChange={e => setF({ ...f, grade: +e.target.value })} title="Сынып" /><select value={f.quarter} onChange={e => setF({ ...f, quarter: +e.target.value })}>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}-тоқсан</option>)}</select></div>
      <input placeholder="Тақырып" value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })} required /><input placeholder="Оқу мақсатының коды" value={f.objective_code} onChange={e => setF({ ...f, objective_code: e.target.value })} />
      <div className="r2"><select value={f.difficulty} onChange={e => setF({ ...f, difficulty: +e.target.value })}><option value={1}>Жеңіл</option><option value={2}>Орташа</option><option value={3}>Күрделі</option></select><input type="number" min={1} value={f.max_score} onChange={e => setF({ ...f, max_score: +e.target.value })} title="Балл" /></div>
      <select value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <textarea placeholder="Сұрақ мәтіні" value={f.text} onChange={e => setF({ ...f, text: e.target.value })} required />
      {(f.type === 'single' || f.type === 'multi') && <textarea placeholder="Нұсқалар (әр жолда біреу)" value={f.opts} onChange={e => setF({ ...f, opts: e.target.value })} />}
      <input placeholder={HINT[f.type]} value={f.ans} onChange={e => setF({ ...f, ans: e.target.value })} required />
      <textarea placeholder="Шешімнің түсіндірмесі" value={f.explanation} onChange={e => setF({ ...f, explanation: e.target.value })} /><button>Банкке қосу</button></form>
      <div className="card"><h3>Банк ({qs.length})</h3>{qs.map(q => <div className="qi" key={q.id}><b>{q.text}</b><small>{q.grade}-сынып · {q.quarter}-тоқсан · {q.topic} · {TYPES[q.type]}</small></div>)}</div></div>}
    {tab === 'tests' && <div className="two"><form className="card f" onSubmit={addTest}><h3>Тест жасау</h3>
      <input placeholder="Атауы" value={tf.title} onChange={e => setTf({ ...tf, title: e.target.value })} required />
      <div className="r2"><input type="number" min={1} value={tf.duration_min} onChange={e => setTf({ ...tf, duration_min: +e.target.value })} title="Минут" /><input type="number" min={1} value={tf.attempts_allowed} onChange={e => setTf({ ...tf, attempts_allowed: +e.target.value })} title="Әрекет саны" /></div>
      <label><input type="checkbox" checked={tf.shuffle} onChange={e => setTf({ ...tf, shuffle: e.target.checked })} /> Сұрақтарды араластыру</label>
      <label>Дұрыс жауаптарды көрсету уақыты (бос = бірден)<input type="datetime-local" value={tf.show_key_after} onChange={e => setTf({ ...tf, show_key_after: e.target.value })} /></label>
      <div className="pick">{qs.map(q => <label key={q.id}><input type="checkbox" checked={sel.includes(q.id)} onChange={e => setSel(e.target.checked ? [...sel, q.id] : sel.filter(x => x !== q.id))} /> {q.text.slice(0, 70)}</label>)}</div><button>Тест жасау ({sel.length})</button></form>
      <div className="card"><h3>Тесттер</h3>{tests.map(t => <div className="qi" key={t.id}><b>{t.title}</b><small>{t.duration_min} мин · {t.published ? 'жарияланған' : 'жоба'}</small>
        <div className="gap"><select value={cls[t.id] || ''} onChange={e => setCls({ ...cls, [t.id]: e.target.value })}><option value="">Сынып</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <button className="sec" onClick={() => assign(t.id)}>Тағайындау</button><button className="sec" onClick={() => publish(t)}>{t.published ? 'Жасыру' : 'Жариялау'}</button><button className="sec" onClick={() => results(t.id)}>Нәтижелер</button></div>
        {res[t.id] && <table><tbody>{res[t.id].length ? res[t.id].map((x, n) => <tr key={n}><td>{x.name}</td><td>{x.score}/{x.max_score}</td><td>{x.pct}%</td></tr>) : <tr><td>Нәтиже жоқ</td></tr>}</tbody></table>}</div>)}</div></div>}</div>)
}
