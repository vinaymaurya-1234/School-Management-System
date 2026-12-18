import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight, CalendarDays, CheckCircle2, ChevronRight, Clock3,
  FileCheck2, GraduationCap, Plus, RefreshCw, Users, Wallet,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import apiClient from '../../api/client'
import './PrincipalWorkspacePreview.css'

const OPERATION_MODULES = ['fees', 'exams']

function getRecords(result) {
  const data = result?.data || {}
  return data.records || data.students || data.teachers || data.classes || data.items || []
}

function isPending(record) {
  const status = String(record?.data?.status || record?.status || '').toLowerCase()
  return ['pending', 'pending_approval', 'review', 'open', 'requested', 'submitted'].includes(status)
    || record?.data?.requiresAttention === true
}

function formatDate(date, options = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat('en-IN', options).format(date)
}

function PrincipalWorkspacePreview() {
  const { user } = useAuth()
  const [data, setData] = useState({
    students: 0, teachers: 0, classes: 0,
    leave: 0, fees: 0, marks: 0, events: [],
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadWorkspace = useCallback(async () => {
    setLoading(true)
    setError('')
    const year = new Date().getFullYear()
    const results = await Promise.allSettled([
      apiClient.get('/students'),
      apiClient.get('/teachers'),
      apiClient.get('/classes'),
      apiClient.get(`/events?year=${year}`),
      apiClient.get('/leave', { params: { status: 'pending' } }),
      ...OPERATION_MODULES.map((module) => apiClient.get(`/operations/${module}`)),
    ])
    const [students, teachers, classes, events, leave, fees, exams] = results
    const leaveCount = leave.status === 'fulfilled'
      ? (leave.value?.data?.requests || []).filter((item) => String(item.status || 'pending').toLowerCase() === 'pending').length
      : 0
    const feeItems = fees.status === 'fulfilled' ? getRecords(fees.value) : []
    const examItems = exams.status === 'fulfilled' ? getRecords(exams.value) : []
    const upcoming = events.status === 'fulfilled'
      ? getRecords(events.value).map((event) => {
        const rawDate = event.date || event.data?.date || event.data?.startDate || event.data?.eventDate
        return { ...event, parsedDate: new Date(rawDate) }
      }).filter((event) => !Number.isNaN(event.parsedDate.getTime()) && event.parsedDate >= new Date(new Date().setHours(0, 0, 0, 0)))
        .sort((a, b) => a.parsedDate - b.parsedDate).slice(0, 4)
      : []

    setData({
      students: students.status === 'fulfilled' ? getRecords(students.value).length : 0,
      teachers: teachers.status === 'fulfilled' ? getRecords(teachers.value).length : 0,
      classes: classes.status === 'fulfilled' ? getRecords(classes.value).length : 0,
      leave: leaveCount,
      fees: feeItems.filter(isPending).length,
      marks: examItems.filter(isPending).length,
      events: upcoming,
    })
    if (results.some((result) => result.status === 'rejected')) {
      setError('Some workspace information could not be loaded. Refresh to try again.')
    }
    setLoading(false)
  }, [])

  useEffect(() => { loadWorkspace() }, [loadWorkspace])

  const today = useMemo(() => new Date(), [])
  const greeting = today.getHours() < 12 ? 'Good morning' : today.getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const pendingTotal = data.leave + data.fees + data.marks
  const attentionItems = [
    { label: 'Leave requests', count: data.leave, detail: 'Staff requests awaiting review', to: '/module/teacher-attendance-requests', icon: Clock3, tint: 'lavender' },
    { label: 'Fee verification', count: data.fees, detail: 'Payments requiring attention', to: '/module/fees', icon: Wallet, tint: 'mint' },
    { label: 'Marks publication', count: data.marks, detail: 'Exam records awaiting review', to: '/module/exams', icon: FileCheck2, tint: 'peach' },
  ]

  return (
    <main className="principal-workspace">
      <div className="pw-topline">
        <div className="pw-breadcrumb"><span>School workspace</span><ChevronRight size={14} /><strong>Principal</strong></div>
        <button className="pw-refresh" type="button" onClick={loadWorkspace} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'pw-spin' : ''} /> Refresh
        </button>
      </div>

      <header className="pw-welcome">
        <div>
          <span className="pw-eyebrow">YOUR SCHOOL, IN MOTION</span>
          <h1>{greeting}, {user?.name?.trim() || 'Principal'}.</h1>
          <p>Here’s what needs your attention across the school today.</p>
        </div>
        <div className="pw-date">
          <span>{formatDate(today, { weekday: 'long' })}</span>
          <strong>{formatDate(today, { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
        </div>
      </header>

      {error && <div className="pw-error" role="status">{error}</div>}

      <section className="pw-overview" aria-label="School at a glance">
        <div className="pw-overview-label"><span>AT A GLANCE</span><small>Live school records</small></div>
        <div className="pw-metric"><GraduationCap size={18} /><strong>{loading ? '—' : data.students.toLocaleString('en-IN')}</strong><span>Students</span></div>
        <div className="pw-metric"><Users size={18} /><strong>{loading ? '—' : data.teachers.toLocaleString('en-IN')}</strong><span>Teachers</span></div>
        <div className="pw-metric"><CalendarDays size={18} /><strong>{loading ? '—' : data.classes.toLocaleString('en-IN')}</strong><span>Classes</span></div>
        <div className="pw-overview-link"><Link to="/module/reports">Explore reports <ArrowUpRight size={15} /></Link></div>
      </section>

      <div className="pw-workspace-grid">
        <section className="pw-attention">
          <div className="pw-section-heading">
            <div><span className="pw-eyebrow">WORK QUEUE</span><h2>Needs your attention</h2></div>
            <span className="pw-queue-total">{loading ? '—' : pendingTotal} open</span>
          </div>
          <div className="pw-queue-list">
            {attentionItems.map((item) => {
              const Icon = item.icon
              return (
                <Link className="pw-queue-item" to={item.to} key={item.label}>
                  <span className={`pw-queue-icon ${item.tint}`}><Icon size={19} /></span>
                  <span className="pw-queue-copy"><strong>{item.label}</strong><small>{item.detail}</small></span>
                  <span className="pw-queue-count">{loading ? '—' : item.count}</span>
                  <ChevronRight size={17} className="pw-queue-chevron" />
                </Link>
              )
            })}
          </div>
          <div className="pw-queue-footer"><CheckCircle2 size={16} /><span>Keep your school operations moving</span></div>
        </section>

        <section className="pw-calendar">
          <div className="pw-section-heading">
            <div><span className="pw-eyebrow">SCHOOL CALENDAR</span><h2>Coming up</h2></div>
            <Link to="/module/events" className="pw-text-link">Full calendar <ArrowUpRight size={15} /></Link>
          </div>
          {loading ? <div className="pw-empty">Loading upcoming events…</div> : data.events.length ? (
            <div className="pw-event-list">
              {data.events.map((event) => (
                <Link className="pw-event" to="/module/events" key={event._id || event.id || event.title}>
                  <span className="pw-event-date"><strong>{formatDate(event.parsedDate, { day: '2-digit' })}</strong><small>{formatDate(event.parsedDate, { month: 'short' })}</small></span>
                  <span className="pw-event-copy"><strong>{event.title || event.name || 'School event'}</strong><small>{formatDate(event.parsedDate, { weekday: 'long', year: 'numeric' })}</small></span>
                  <ChevronRight size={16} />
                </Link>
              ))}
            </div>
          ) : <div className="pw-empty"><CalendarDays size={22} /><span>No upcoming events scheduled.</span></div>}
          <Link to="/module/events" className="pw-calendar-add"><Plus size={16} /> Manage school events</Link>
        </section>
      </div>

      <section className="pw-shortcuts">
        <div className="pw-shortcuts-heading"><div><span className="pw-eyebrow">GET THINGS DONE</span><h2>Jump back into work</h2></div></div>
        <div className="pw-shortcut-list">
          <Link to="/module/students"><span className="pw-shortcut-icon blue"><GraduationCap size={18} /></span><span><strong>Student directory</strong><small>Admissions and student records</small></span><ArrowUpRight size={16} /></Link>
          <Link to="/module/teachers"><span className="pw-shortcut-icon violet"><Users size={18} /></span><span><strong>Teaching team</strong><small>Teachers and assignments</small></span><ArrowUpRight size={16} /></Link>
          <Link to="/module/timetable"><span className="pw-shortcut-icon green"><CalendarDays size={18} /></span><span><strong>Timetable</strong><small>Classes and academic schedule</small></span><ArrowUpRight size={16} /></Link>
          <Link to="/module/fees"><span className="pw-shortcut-icon amber"><Wallet size={18} /></span><span><strong>Finance desk</strong><small>Fees and payment records</small></span><ArrowUpRight size={16} /></Link>
        </div>
      </section>
      <footer className="pw-footer">School operations workspace <span>·</span> Information from your connected school records</footer>
    </main>
  )
}

export default PrincipalWorkspacePreview
