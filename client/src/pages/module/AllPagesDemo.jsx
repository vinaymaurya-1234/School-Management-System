import { useEffect, useMemo, useState } from 'react'
import { ArrowDownToLine, ArrowUpRight, ChevronRight, GraduationCap, Plus, Search, SlidersHorizontal, Users } from 'lucide-react'
import apiClient from '../../api/client'
import './AllPagesDemo.css'

export default function AllPagesDemo() {
  const [students,setStudents]=useState([])
  const [query,setQuery]=useState('')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{ let live=true; apiClient.get('/students').then(({data})=>{if(live)setStudents(data.students||data.records||[])}).catch(e=>{if(live)setError(e.response?.data?.message||'Could not load student records.')}).finally(()=>{if(live)setLoading(false)}); return ()=>{live=false} },[])
  const filtered=useMemo(()=>students.filter(s=>[s.name,s.admissionNumber,s.email].some(v=>String(v||'').toLowerCase().includes(query.toLowerCase()))),[students,query])
  return <main className="all-demo">
    <div className="ad-crumb">SCHOOL WORKSPACE <ChevronRight size={13}/> DIRECTORY <ChevronRight size={13}/> <b>STUDENTS</b></div>
    <header className="ad-head"><div><span className="ad-kicker">PEOPLE & ACADEMICS</span><h1>Student directory</h1><p>One clear view of the students who make up your school.</p></div><div className="ad-actions"><button className="ad-secondary"><ArrowDownToLine size={16}/> Export</button><button className="ad-primary"><Plus size={17}/> Add student</button></div></header>
    <section className="ad-overview"><div className="ad-total"><span className="ad-icon"><GraduationCap size={19}/></span><div><small>ENROLLED STUDENTS</small><strong>{loading?'—':students.length.toLocaleString('en-IN')}</strong></div></div><div className="ad-note"><span className="ad-live"></span> Connected to your school records</div></section>
    <section className="ad-directory"><div className="ad-directory-top"><div><span className="ad-kicker">DIRECTORY</span><h2>All students <small>{loading?'':filtered.length}</small></h2></div><button className="ad-filter"><SlidersHorizontal size={15}/> Filters</button></div>
      <div className="ad-tools"><label><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by student name, admission no…"/></label><span>Showing {loading?'…':filtered.length} records</span></div>
      {error&&<p className="ad-error">{error}</p>}
      <div className="ad-table-wrap"><table><thead><tr><th>STUDENT</th><th>ADMISSION NO.</th><th>CLASS / SECTION</th><th>STATUS</th><th></th></tr></thead><tbody>
      {loading?<tr><td colSpan="5" className="ad-empty">Loading live student records…</td></tr>:filtered.length?filtered.slice(0,30).map(s=><tr key={s._id||s.userId}><td><div className="ad-person"><span>{String(s.name||'S').trim().charAt(0).toUpperCase()}</span><div><b>{s.name||'Unnamed student'}</b><small>{s.email||'Student account'}</small></div></div></td><td>{s.admissionNumber||'—'}</td><td>{s.className||s.class?.name||'—'} {s.section?.name||''}</td><td><i className="ad-status">{s.status||'Active'}</i></td><td><ChevronRight size={17}/></td></tr>):<tr><td colSpan="5" className="ad-empty">No matching student records.</td></tr>}
      </tbody></table></div><div className="ad-foot">Preview only · Existing student-management page remains unchanged.</div>
    </section>
    <div className="ad-bottom"><Users size={15}/> A calmer, more focused workspace for everyday school operations <ArrowUpRight size={15}/></div>
  </main>
}
