import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CreditCard,
  ChevronRight,
  Clock3,
  FileText,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
  Users,
  CalendarDays,
  Layers3,
  FileCheck2,
  Settings2,
  Tag,
  Wallet,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { MODULES } from '../../config/moduleConfig'
import apiClient from '../../api/client'
import './ModulePage.css'
import './ModuleRedesign.css'
import '../../styles/SchoolUX.css'
import '../../styles/SchoolUXFix.css'

import '../../styles/StudentSchoolLife.css'
const statusClass = (value) => {
  const text = String(value).toLowerCase()
  if (['active', 'paid', 'good', 'processed', 'published', 'open', 'up', 'stable'].some((item) => text.includes(item))) return 'success'
  if (['due', 'attention', 'pending', 'review', 'leave', 'watch', 'partial'].some((item) => text.includes(item))) return 'warning'
  return ''
}

const curriculum = {
  primary: {
    label: 'Primary · Classes 1–4',
    classes: {
      1: ['English', 'Hindi', 'Marathi', 'Mathematics', 'EVS', 'Computer Basics', 'General Knowledge'],
      2: ['English', 'Hindi', 'Marathi', 'Mathematics', 'EVS', 'Computer Basics', 'General Knowledge'],
      3: ['English', 'Hindi', 'Marathi', 'Mathematics', 'EVS', 'Computer Science', 'General Knowledge'],
      4: ['English', 'Hindi', 'Marathi', 'Mathematics', 'EVS', 'Computer Science', 'General Knowledge'],
    },
  },
  middle: {
    label: 'Middle & Secondary · Classes 5–10',
    classes: {
      5: ['English', 'Hindi', 'Marathi', 'Mathematics', 'Science', 'Social Science', 'Computer Science'],
      6: ['English', 'Hindi', 'Marathi', 'Mathematics', 'Science', 'History', 'Geography', 'Computer Science'],
      7: ['English', 'Hindi', 'Marathi', 'Mathematics', 'Science', 'History', 'Geography', 'Computer Science'],
      8: ['English', 'Hindi', 'Marathi', 'Mathematics', 'Science', 'History', 'Geography', 'Computer Science'],
      9: ['English', 'Hindi', 'Marathi', 'Mathematics', 'Science', 'History', 'Geography', 'Computer Science'],
      10: ['English', 'Hindi', 'Marathi', 'Mathematics', 'Science', 'History', 'Geography', 'Computer Science'],
    },
  },
  senior: {
    label: 'Senior Secondary · Classes 11–12',
    classes: {
      11: ['English', 'Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science'],
      12: ['English', 'Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science'],
    },
  },
}

const subjectTeachers = {
  Mathematics: 'Priya Nair',
  Science: 'Rahul Verma',
  English: 'Sneha Kapoor',
  'Social Science': 'Meera Iyer',
  History: 'Meera Iyer',
  Geography: 'Meera Iyer',
  'Computer Science': 'Amit Joshi',
  'Computer Basics': 'Amit Joshi',
  Hindi: 'Neha Patel',
  Marathi: 'Karan Shah',
  Physics: 'Rahul Verma',
  Chemistry: 'Rahul Verma',
  Biology: 'Neha Patel',
  EVS: 'Sneha Kapoor',
}

function DataTable({ columns, rows, className = '' }) {
  return (
    <div className="directory-table-wrap">
      {rows.length ? (
        <table className={`directory-table ${className}`}>
          <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
          <tbody>{rows.map((row, rowIndex) => (
            <tr key={`${row[0]}-${rowIndex}`}>
              {row.map((cell, cellIndex) => <td key={`${cell}-${cellIndex}`}>{cellIndex === 0 ? <strong>{cell}</strong> : cellIndex === row.length - 1 ? <span className={`status-pill ${statusClass(cell)}`}>{cell}</span> : cell}</td>)}
            </tr>
          ))}</tbody>
        </table>
      ) : <div className="module-no-results">No records match the current search.</div>}
    </div>
  )
}

function VariantHeader({ kicker, title, description, chip }) {
  return (
    <div className="variant-header">
      <div><span className="variant-kicker">{kicker}</span><h2>{title}</h2><p>{description}</p></div>
      {chip && <span className="variant-chip">{chip}</span>}
    </div>
  )
}

function ModulePage({ moduleKey }) {
  const { user, updateUser } = useAuth()
  const [profileForm, setProfileForm] = useState({ name: user?.name || '', email: user?.email || '', currentPassword: '', newPassword: '' })
  const [profileSchool, setProfileSchool] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [teacherRows, setTeacherRows] = useState([])
  const [teacherAssignments, setTeacherAssignments] = useState([])
  const [teacherEnrollments, setTeacherEnrollments] = useState([])
  const [selectedStudentClass, setSelectedStudentClass] = useState('all')
  const [selectedStudentSection, setSelectedStudentSection] = useState('all')
  const [studentTab, setStudentTab] = useState('all')
  const [teacherLoading, setTeacherLoading] = useState(false)
  const [teacherLoadError, setTeacherLoadError] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    if (moduleKey !== 'profile') return
    let active = true
    setProfileLoading(true)
    apiClient.get('/auth/me')
      .then(({ data }) => {
        if (!active) return
        const account = data.user || {}
        setProfileForm((current) => ({ ...current, name: account.name || '', email: account.email || '' }))
        setProfileSchool(data.school || null)
        if (updateUser) updateUser(account)
      })
      .catch((error) => {
        if (active) setProfileError(error.response?.data?.message || 'Could not load your saved profile. Please retry.')
      })
      .finally(() => { if (active) setProfileLoading(false) })
    return () => { active = false }
  }, [moduleKey])

  const saveProfile = async (event) => {
    event.preventDefault()
    setProfileError('')
    setProfileSuccess('')
    const isParentProfile = user?.role === 'parent'
    if (!profileForm.name.trim() || (!isParentProfile && !profileForm.email.trim())) {
      setProfileError(isParentProfile ? 'Full name is required.' : 'Name and email are required.')
      return
    }
    if (profileForm.newPassword && profileForm.newPassword.length < 6) {
      setProfileError('New password must be at least 6 characters.')
      return
    }
    if (profileForm.newPassword && !profileForm.currentPassword) {
      setProfileError('Enter your current password to set a new password.')
      return
    }
    setProfileSaving(true)
    try {
      const payload = { name: profileForm.name.trim() }
      const enteredEmail = profileForm.email.trim().toLowerCase()
      if (enteredEmail) payload.email = enteredEmail
      if (profileForm.newPassword) {
        payload.currentPassword = profileForm.currentPassword
        payload.password = profileForm.newPassword
      }
      const { data } = await apiClient.put('/auth/me', payload)
      const savedEmail = String(data.user?.email || '').trim().toLowerCase()
      if (payload.email && savedEmail !== payload.email) {
        throw new Error('The server did not confirm the new email address. Your changes were not confirmed as saved; please retry.')
      }
      if (updateUser && data.user) updateUser(data.user)
      setProfileForm((current) => ({ ...current, name: data.user?.name || current.name, email: savedEmail, currentPassword: '', newPassword: '' }))
      setProfileSuccess('Your profile was saved and verified in the school database.')
    } catch (error) {
      setProfileError(error.response?.data?.message || error.message || 'Profile could not be saved. Please try again.')
    } finally {
      setProfileSaving(false)
    }
  }

  const [selectedCurriculumClass, setSelectedCurriculumClass] = useState('6')
  const [customSubjects, setCustomSubjects] = useState({})
  const [newSubject, setNewSubject] = useState('')
  const [newCode, setNewCode] = useState('')
  const [newType, setNewType] = useState('Elective')
  const [feeTab, setFeeTab] = useState('Overview')
  const [feeData, setFeeData] = useState({ summary: {}, accounts: [], payments: [], available: false })
  const [feeOptions, setFeeOptions] = useState({ academicYears: [], classes: [], sections: [] })
  const [feeStructures, setFeeStructures] = useState([])
  const [feeStudents, setFeeStudents] = useState([])
  const [feeLoading, setFeeLoading] = useState(false)
  const [feeError, setFeeError] = useState('')
  const [feeNotice, setFeeNotice] = useState('')
  const [feeSearch, setFeeSearch] = useState('')
  const [feeStatusFilter, setFeeStatusFilter] = useState('all')
  const [feeClassFilter, setFeeClassFilter] = useState('all')
  const [feeSectionFilter, setFeeSectionFilter] = useState('all')
  const [feeMethodFilter, setFeeMethodFilter] = useState('all')
  const [feeFromDate, setFeeFromDate] = useState('')
  const [feeToDate, setFeeToDate] = useState('')
  const [feeFiltersOpen, setFeeFiltersOpen] = useState(false)
  const [feePeriod, setFeePeriod] = useState('this-month')
  const [feeYear, setFeeYear] = useState('')
  const [feeClass, setFeeClass] = useState('')
  const [editingFeeStructureId, setEditingFeeStructureId] = useState('')
  const [feeStructureName, setFeeStructureName] = useState('')
  const [feeComponents, setFeeComponents] = useState([{ name: 'Tuition fee', amount: '' }])
  const [feeInstalments, setFeeInstalments] = useState([{ name: 'Instalment 1', amount: '', dueDate: '' }])
  const [feeAssignYear, setFeeAssignYear] = useState('')
  const [feeAssignClass, setFeeAssignClass] = useState('')
  const [feeAssignStructure, setFeeAssignStructure] = useState('')
  const [feeInstallmentStructureId, setFeeInstallmentStructureId] = useState('')
  const [feeInstallmentRows, setFeeInstallmentRows] = useState([])
  const [feeAdjustmentAccount, setFeeAdjustmentAccount] = useState('')
  const [feeAdjustmentAmount, setFeeAdjustmentAmount] = useState('')
  const [feeAdjustmentLabel, setFeeAdjustmentLabel] = useState('Concession')
  const [feeAdjustmentReason, setFeeAdjustmentReason] = useState('')
  const [feePaymentAccount, setFeePaymentAccount] = useState('')
  const [feePaymentSearch, setFeePaymentSearch] = useState('')
  const [feePaymentResults, setFeePaymentResults] = useState([])
  const [feePaymentSearchLoading, setFeePaymentSearchLoading] = useState(false)
  const [selectedFeePaymentAccount, setSelectedFeePaymentAccount] = useState(null)
  const [feePaymentInstalment, setFeePaymentInstalment] = useState('')
  const [feePaymentAmount, setFeePaymentAmount] = useState('')
  const [feePaymentMethod, setFeePaymentMethod] = useState('cash')
  const [feePaymentReference, setFeePaymentReference] = useState('')
  const [feeBusy, setFeeBusy] = useState(false)
  const [feeRecordRows, setFeeRecordRows] = useState([])
  const [feeRecordPage, setFeeRecordPage] = useState(1)
  const [feeRecordPagination, setFeeRecordPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 0 })
  const [feeRecordSearch, setFeeRecordSearch] = useState('')
  const [feeRecordStatus, setFeeRecordStatus] = useState('verified')
  const [feeRecordMethod, setFeeRecordMethod] = useState('all')
  const [feeRecordClass, setFeeRecordClass] = useState('all')
  const [feeRecordFrom, setFeeRecordFrom] = useState('')
  const [feeRecordTo, setFeeRecordTo] = useState('')
  const [feeRecordLoading, setFeeRecordLoading] = useState(false)
  const configuredModule = MODULES[moduleKey]

  useEffect(() => {
    if (moduleKey !== 'fees' || !['principal', 'accountant'].includes(user?.role) || feeTab !== 'Fee Records') return
    let active = true
    setFeeError('')
    setFeeRecordLoading(true)
    apiClient.get('/fees/payments/records', { params: {
      page: feeRecordPage, limit: 25, q: feeRecordSearch.trim(), status: feeRecordStatus,
      method: feeRecordMethod, classId: feeRecordClass === 'all' ? '' : feeRecordClass,
      from: feeRecordFrom, to: feeRecordTo,
    } }).then(({ data }) => {
      if (!active) return
      setFeeRecordRows(data.records || [])
      setFeeRecordPagination(data.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 })
    }).catch((error) => {
      if (active) {
        setFeeRecordRows([])
        setFeeError(error.response?.data?.message || 'Could not load fee records.')
      }
    }).finally(() => { if (active) setFeeRecordLoading(false) })
    return () => { active = false }
  }, [moduleKey, user?.role, feeTab, feeRecordPage, feeRecordSearch, feeRecordStatus, feeRecordMethod, feeRecordClass, feeRecordFrom, feeRecordTo])

  useEffect(() => {
    if (user?.role !== 'principal' && user?.role !== 'accountant') return
    const query = feePaymentSearch.trim()
    if (selectedFeePaymentAccount || query.length < 2 || feeTab !== 'Payments') {
      setFeePaymentResults([])
      setFeePaymentSearchLoading(false)
      return
    }
    let current = true
    const timeout = setTimeout(async () => {
      setFeePaymentSearchLoading(true)
      try {
        const response = await apiClient.get('/fees/accounts/search', { params: { q: query } })
        if (current) setFeePaymentResults(response.data?.accounts || [])
      } catch (error) {
        if (current) {
          setFeePaymentResults([])
          setFeeError(error.response?.data?.message || 'Could not search fee accounts.')
        }
      } finally {
        if (current) setFeePaymentSearchLoading(false)
      }
    }, 250)
    return () => { current = false; clearTimeout(timeout) }
  }, [feePaymentSearch, selectedFeePaymentAccount, feeTab, user?.role])

  useEffect(() => {
    if (user?.role !== 'teacher') {
      setTeacherRows([])
      setTeacherAssignments([])
      setTeacherEnrollments([])
      setTeacherLoadError('')
      return
    }
    let mounted = true
    setTeacherLoading(true)
    setTeacherLoadError('')
    ;(async () => {
      try {
        const yearResponse = await apiClient.get('/academic/years')
        const years = yearResponse.data.years || []
        const year = years.find((item) => item.isActive) || years[0]
        if (!year) {
          if (mounted) { setTeacherRows([]); setTeacherAssignments([]); setTeacherEnrollments([]) }
          return
        }
        const [assignmentResponse, enrollmentResponse] = await Promise.all([
          apiClient.get('/academic/teacher-assignments', { params: { academicYear: year._id, teacherId: user.id } }),
          apiClient.get('/academic/enrollments', { params: { academicYear: year._id } }),
        ])
        if (!mounted) return
        const assignments = assignmentResponse.data.assignments || []
        const enrollments = enrollmentResponse.data.enrollments || []
        setTeacherAssignments(assignments)
        setTeacherEnrollments(enrollments)
        const sectionIds = new Set(assignments.map((item) => String(item.section?._id || item.section || '')).filter(Boolean))
        if (['students', 'my-students'].includes(moduleKey)) {
          setTeacherRows(enrollments
            .filter((item) => sectionIds.has(String(item.section?._id || item.section || '')))
            .map((item) => [item.student?.name || 'Student record', item.class?.name ? `Class ${item.class.name}` : '—', item.section?.name || '—', 'Enrolled']))
        } else if (moduleKey === 'my-classes') {
          const seen = new Set()
          setTeacherRows(assignments.filter((item) => {
            const key = `${item.class?._id || item.class}:${item.section?._id || item.section}`
            if (seen.has(key)) return false
            seen.add(key)
            return true
          }).map((item) => [
            item.class?.name ? `Class ${item.class.name}` : 'Class',
            item.section?.name || '—',
            assignments.filter((assignment) => String(assignment.class?._id || assignment.class) === String(item.class?._id || item.class) && String(assignment.section?._id || assignment.section) === String(item.section?._id || item.section)).map((assignment) => assignment.subject?.name).filter(Boolean).join(', ') || '—',
            'Assigned',
          ]))
        } else {
          setTeacherRows([])
        }
      } catch (err) {
        if (mounted) {
          setTeacherRows([])
          setTeacherAssignments([])
          setTeacherEnrollments([])
          setTeacherLoadError(err.response?.data?.message || 'Unable to load records assigned to your teacher account.')
        }
      } finally {
        if (mounted) setTeacherLoading(false)
      }
    })()
    return () => { mounted = false }
  }, [user?.id, user?.role, moduleKey])

  const module = user?.role === 'teacher' && configuredModule
    ? {
        ...configuredModule,
        stats: [],
        rows: teacherRows,
        columns: ['students', 'my-students'].includes(moduleKey)
          ? ['Student', 'Class', 'Section', 'Enrollment']
          : moduleKey === 'my-classes'
            ? ['Class', 'Section', 'Assigned subjects', 'Status']
            : configuredModule.columns,
        actions: [],
      }
    : configuredModule

  const filteredRows = useMemo(() => {
    if (!module) return []
    const value = query.trim().toLowerCase()
    if (!value) return module.rows
    return module.rows.filter((row) => row.some((cell) => String(cell).toLowerCase().includes(value)))
  }, [module, query])

  const selectedClassNumber = Number(selectedCurriculumClass)
  const baseSubjects = useMemo(() => {
    for (const group of Object.values(curriculum)) {
      if (group.classes[selectedClassNumber]) return group.classes[selectedClassNumber]
    }
    return []
  }, [selectedClassNumber])

  const selectedSubjects = useMemo(() => [
    ...baseSubjects.map((name) => ({ name, type: ['Computer Basics', 'General Knowledge', 'EVS'].includes(name) ? 'Activity' : 'Core', code: name.split(' ').map((part) => part[0]).join('').slice(0, 4).toUpperCase(), teacher: subjectTeachers[name] || 'Not assigned' })),
    ...(customSubjects[selectedClassNumber] || []),
  ], [baseSubjects, customSubjects, selectedClassNumber])

  useEffect(() => {
    if (moduleKey !== 'fees' || !user?.id) return
    let active = true
    const loadFees = async () => {
      setFeeLoading(true)
      setFeeError('')
      try {
        const finance = ['principal', 'accountant'].includes(user.role)
        const summary = await apiClient.get('/fees/summary')
        if (!active) return
        setFeeData(summary.data || { summary: {}, accounts: [], payments: [], available: false })
        if (finance) {
          const results = await Promise.allSettled([
            apiClient.get('/fees/options'),
            apiClient.get('/fees/structures'),
            apiClient.get('/fees/students'),
          ])
          const feeOptionsResponse = results[0].status === 'fulfilled' ? results[0].value.data : null
          const structures = results[1].status === 'fulfilled' ? results[1].value.data : []
          let students = results[2].status === 'fulfilled' ? results[2].value.data : []
          // Academic Setup is the source of truth for years/classes/sections.
          // Fetch its endpoints directly on every load so stale/partial fee options cannot hide real records.
          const academic = await Promise.allSettled([
            apiClient.get('/academic/years'),
            apiClient.get('/academic/classes'),
            apiClient.get('/academic/sections'),
          ])
          const academicYears = academic[0].status === 'fulfilled' ? academic[0].value.data?.years : null
          const academicClasses = academic[1].status === 'fulfilled' ? academic[1].value.data?.classes : null
          const academicSections = academic[2].status === 'fulfilled' ? academic[2].value.data?.sections : null
          const options = {
            academicYears: Array.isArray(academicYears) && academicYears.length ? academicYears : feeOptionsResponse?.academicYears || [],
            classes: Array.isArray(academicClasses) && academicClasses.length ? academicClasses : feeOptionsResponse?.classes || [],
            sections: Array.isArray(academicSections) && academicSections.length ? academicSections : feeOptionsResponse?.sections || [],
          }
          if (!students.length) {
            const enrollmentResponse = await apiClient.get('/academic/enrollments').catch(() => null)
            students = (enrollmentResponse?.data?.enrollments || []).filter((item) => item.status === 'active' && item.student).map((item) => ({
              studentId: String(item.student._id || item.student.id || item.student),
              name: item.student.name || '',
              email: item.student.email || '',
              classId: item.class?._id || item.class,
              className: item.class?.name || '—',
              sectionId: item.section?._id || item.section,
              sectionName: item.section?.name || '—',
              academicYearId: item.academicYear?._id || item.academicYear,
              admissionNumber: '—',
            }))
          }
          if (!active) return
          setFeeOptions({ academicYears: options?.academicYears || [], classes: options?.classes || [], sections: options?.sections || [] })
          setFeeStructures(Array.isArray(structures) ? structures : [])
          setFeeStudents(Array.isArray(students) ? students : [])
          const activeYear = (options?.academicYears || []).find((item) => item.isActive) || options?.academicYears?.[0]
          if (activeYear) {
            setFeeYear((current) => current || activeYear._id)
            setFeeAssignYear((current) => current || activeYear._id)
          }
        }
      } catch (error) {
        if (active) setFeeError(error.response?.data?.message || 'Finance data could not be loaded. Check the server connection and try again.')
      } finally {
        if (active) setFeeLoading(false)
      }
    }
    loadFees()
    return () => { active = false }
  }, [moduleKey, user?.id, user?.role])

  if (!module) return <div className="module-empty"><h2>Module not found</h2><p>The requested section is not configured yet.</p></div>

  const Icon = module.icon
  const actions = module.actions || []
  const searchable = !['profile', 'timetable', 'attendance', 'children', 'reports'].includes(moduleKey)

  const addCustomSubject = () => {
    const name = newSubject.trim()
    if (!name) return
    const exists = selectedSubjects.some((subject) => subject.name.toLowerCase() === name.toLowerCase())
    if (exists) return
    const subject = {
      name,
      type: newType,
      code: (newCode.trim() || name.split(' ').map((part) => part[0]).join('')).slice(0, 5).toUpperCase(),
      teacher: 'Not assigned',
      custom: true,
    }
    setCustomSubjects((current) => ({ ...current, [selectedClassNumber]: [...(current[selectedClassNumber] || []), subject] }))
    setNewSubject('')
    setNewCode('')
    setNewType('Elective')
  }

  const renderDirectory = () => (
    <section className="module-variant-panel directory-full-panel">
      <VariantHeader kicker="SCHOOL DIRECTORY" title={`${module.title} register`} description={module.description} chip={`${filteredRows.length} records`} />
      <DataTable columns={module.columns} rows={filteredRows} />
    </section>
  )

  const renderCardBoard = () => (
    <section className="module-variant-panel">
      <VariantHeader kicker="ACADEMIC SETUP" title={`${module.title} library`} description="Browse school structure as focused records instead of one long table." chip={`${filteredRows.length} records`} />
      <div className="card-board">{filteredRows.map((row, index) => (
        <article className="board-card" key={`${row[0]}-${index}`}>
          <div className="board-card-top"><span className="variant-chip">{row[1]}</span><ChevronRight size={15} color="#a52235" /></div>
          <h3>{row[0]}</h3><p>{row.slice(2, -1).filter(Boolean).join(' · ')}</p>
          <div className="board-meta">{row.slice(2).map((cell, cellIndex) => <span key={`${cell}-${cellIndex}`}>{cell}</span>)}</div>
        </article>
      ))}</div>
    </section>
  )

  const renderSubjects = () => (
    <div className="subjects-workspace">
      <section className="subjects-class-selector">
        <div className="subjects-selector-copy"><span className="variant-kicker">CURRICULUM PLANNER</span><h2>Set subjects class by class</h2><p>Choose any class to see its curriculum. Primary, secondary and senior-secondary classes can have different subjects.</p></div>
        <div className="subjects-class-groups">
          {Object.entries(curriculum).map(([groupKey, group]) => (
            <div className="subject-group" key={groupKey}>
              <span>{group.label}</span>
              <div>{Object.keys(group.classes).map((classNumber) => <button type="button" key={classNumber} className={selectedCurriculumClass === classNumber ? 'active' : ''} onClick={() => setSelectedCurriculumClass(classNumber)}>Class {classNumber}</button>)}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="subjects-summary-row">
        <div><span>Selected class</span><strong>Class {selectedClassNumber}</strong><small>{selectedSubjects.length} subjects configured</small></div>
        <div><span>Curriculum level</span><strong>{selectedClassNumber <= 4 ? 'Primary' : selectedClassNumber <= 10 ? 'Middle & Secondary' : 'Senior Secondary'}</strong><small>Can be customised independently</small></div>
        <div><span>Custom subjects</span><strong>{(customSubjects[selectedClassNumber] || []).length}</strong><small>Added for this class</small></div>
      </section>

      <section className="subjects-list-panel">
        <VariantHeader kicker={`CLASS ${selectedClassNumber} CURRICULUM`} title={`Subjects for Class ${selectedClassNumber}`} description="Each class has its own subject mapping. A subject added here belongs to this class only." chip={`${selectedSubjects.length} subjects`} />
        <div className="subject-cards-grid">{selectedSubjects.map((subject) => (
          <article className={`subject-card ${subject.custom ? 'custom' : ''}`} key={`${subject.name}-${subject.code}`}>
            <div className="subject-card-top"><span className={`subject-type ${subject.type.toLowerCase().replace(/\s+/g, '-')}`}>{subject.type}</span><span className="subject-code">{subject.code}</span></div>
            <h3>{subject.name}</h3>
            <p>Teacher: <strong>{subject.teacher}</strong></p>
            <div className="subject-card-footer"><span>Class {selectedClassNumber}</span><span>{subject.custom ? 'Custom subject' : 'Standard curriculum'}</span></div>
          </article>
        ))}</div>
      </section>

      <section className="subject-add-panel">
        <div><span className="variant-kicker">ADD TO CLASS {selectedClassNumber}</span><h2>Add a new subject</h2><p>Example: add Political Science only to Class 8 without changing other classes.</p></div>
        <div className="subject-add-form">
          <label><span>Subject name</span><input value={newSubject} onChange={(event) => setNewSubject(event.target.value)} placeholder="e.g. Political Science" /></label>
          <label><span>Code</span><input value={newCode} onChange={(event) => setNewCode(event.target.value)} placeholder="POL" /></label>
          <label><span>Type</span><select value={newType} onChange={(event) => setNewType(event.target.value)}><option>Elective</option><option>Core</option><option>Activity</option></select></label>
          <button type="button" className="primary-button" onClick={addCustomSubject}><Plus size={16} /> Add to Class {selectedClassNumber}</button>
        </div>
      </section>
    </div>
  )

  const renderTimetable = () => (
    <div className="module-variant-shell"><div className="schedule-toolbar"><div><strong>Weekly teaching grid</strong><span> · Main campus · 2026–27</span></div><span><Clock3 size={12} /> No scheduling conflicts</span></div>
      <section className="module-variant-panel" style={{ overflowX: 'auto' }}><div className="schedule-board">
        {module.columns.map((column, index) => <div className="schedule-head" key={column}>{index === 0 ? 'Period' : column}</div>)}
        {module.rows.map((row, rowIndex) => <div className="schedule-row" key={`row-${rowIndex}`}><div className="schedule-time">{row[0]}</div>{row.slice(1).map((cell, cellIndex) => <div className="schedule-cell" key={`${rowIndex}-${cellIndex}`}><strong>{cell}</strong><span>{cellIndex % 2 === 0 ? 'Room 204' : 'Main block'}</span></div>)}</div>)}
      </div></section>
    </div>
  )

  const renderAttendance = () => (
    <section className="module-variant-panel"><VariantHeader kicker="DAILY OPERATIONS" title="Attendance pulse" description="A visual read of class attendance before drilling into the register." chip="Today" />
      <div className="attendance-overview"><div className="attendance-ring-card"><div className="attendance-ring"><div><strong>{module.stats[0][1]}</strong><span>school average</span></div></div></div>
        <div className="attendance-bars">{filteredRows.map((row) => { const value = Number.parseFloat(row[row.length - 1]) || 0; return <div className="attendance-bar-row" key={row[0]}><span>{row[0]}</span><div className="attendance-bar-track"><div className="attendance-bar-fill" style={{ width: `${Math.min(value, 100)}%` }} /></div><strong>{value}%</strong></div> })}</div>
      </div>
    </section>
  )

  const refreshFees = async () => {
    const response = await apiClient.get('/fees/summary')
    setFeeData(response.data || { summary: {}, accounts: [], payments: [], available: false })
    if (['principal', 'accountant'].includes(user?.role)) {
      const [optionsResult, structuresResult, studentsResult, yearsResult, classesResult, sectionsResult] = await Promise.allSettled([
        apiClient.get('/fees/options'), apiClient.get('/fees/structures'), apiClient.get('/fees/students'),
        apiClient.get('/academic/years'), apiClient.get('/academic/classes'), apiClient.get('/academic/sections'),
      ])
      const options = optionsResult.status === 'fulfilled' ? optionsResult.value.data : {}
      const years = yearsResult.status === 'fulfilled' ? yearsResult.value.data?.years : null
      const classes = classesResult.status === 'fulfilled' ? classesResult.value.data?.classes : null
      const sections = sectionsResult.status === 'fulfilled' ? sectionsResult.value.data?.sections : null
      setFeeOptions({
        academicYears: Array.isArray(years) && years.length ? years : options.academicYears || [],
        classes: Array.isArray(classes) && classes.length ? classes : options.classes || [],
        sections: Array.isArray(sections) && sections.length ? sections : options.sections || [],
      })
      setFeeStructures(structuresResult.status === 'fulfilled' && Array.isArray(structuresResult.value.data) ? structuresResult.value.data : [])
      setFeeStudents(studentsResult.status === 'fulfilled' && Array.isArray(studentsResult.value.data) ? studentsResult.value.data : [])
    }
  }

  const submitFeeStructure = async (event) => {
    event.preventDefault()
    setFeeBusy(true); setFeeError(''); setFeeNotice('')
    try {
      const payload = {
        academicYear: feeYear, class: feeClass, name: feeStructureName,
        components: feeComponents.map((item) => ({ name: item.name, amount: Number(item.amount) })),
        instalments: feeInstalments.map((item) => ({ name: item.name, amount: Number(item.amount), dueDate: item.dueDate })),
      }
      if (editingFeeStructureId) {
        await apiClient.put(`/fees/structures/${editingFeeStructureId}`, payload)
        setFeeNotice('Fee structure updated. Existing student accounts keep their previously assigned instalment schedule; the updated plan applies to future assignments.')
      } else {
        const response = await apiClient.post('/fees/structures', payload)
        const assignment = response.data?.assignment || {}
        setFeeNotice(`Fee structure saved. Fees automatically assigned to ${assignment.assigned || 0} enrolled students; ${assignment.alreadyAssigned || 0} already had an account.`)
      }
      setEditingFeeStructureId('')
      setFeeStructureName(''); setFeeComponents([{ name: 'Tuition fee', amount: '' }])
      setFeeInstalments([{ name: 'Instalment 1', amount: '', dueDate: '' }])
      await refreshFees()
      setFeeTab('Fee structure')
    } catch (error) { setFeeError(error.response?.data?.message || 'Could not save the fee structure.') }
    finally { setFeeBusy(false) }
  }

  const assignFeeAccount = async (event) => {
    event.preventDefault()
    setFeeBusy(true); setFeeError(''); setFeeNotice('')
    try {
      const response = await apiClient.post('/fees/accounts/assign-class', {
        academicYear: feeAssignYear,
        classId: feeAssignClass,
        feeStructureId: feeAssignStructure,
      })
      const result = response.data || {}
      setFeeNotice(`Class fee assignment complete: ${result.assigned || 0} new accounts created; ${result.alreadyAssigned || 0} already assigned; ${result.totalEnrolled || 0} active students checked across all sections.`)
      await refreshFees()
      setFeeTab('Student dues')
    } catch (error) { setFeeError(error.response?.data?.message || 'Could not assign fees to this class.') }
    finally { setFeeBusy(false) }
  }

  const saveFeeInstalments = async (event) => {
    event.preventDefault()
    const structure = feeStructures.find((item) => String(item._id) === String(feeInstallmentStructureId))
    if (!structure) return setFeeError('Select a fee structure first.')
    setFeeBusy(true); setFeeError(''); setFeeNotice('')
    try {
      const components = (structure.components || []).map((item) => ({ name: item.name, amount: Number(item.amount) }))
      await apiClient.put(`/fees/structures/${structure._id}`, {
        academicYear: structure.academicYear?._id || structure.academicYear,
        class: structure.class?._id || structure.class,
        name: structure.name,
        components,
        instalments: feeInstallmentRows.map((item) => ({ name: item.name, amount: Number(item.amount), dueDate: item.dueDate })),
      })
      setFeeNotice('Instalment plan updated. Existing student accounts keep their current copied schedule; this plan is used for new fee accounts.')
      await refreshFees()
      const refreshed = await apiClient.get('/fees/structures')
      const next = (refreshed.data || []).find((item) => String(item._id) === String(feeInstallmentStructureId))
      if (next) setFeeInstallmentRows((next.instalments || []).map((item) => ({ name: item.name, amount: String(item.amount), dueDate: item.dueDate ? new Date(item.dueDate).toISOString().slice(0, 10) : '' })))
    } catch (error) { setFeeError(error.response?.data?.message || 'Could not update the instalment plan.') }
    finally { setFeeBusy(false) }
  }

  const submitFeeAdjustment = async (event) => {
    event.preventDefault()
    setFeeBusy(true); setFeeError(''); setFeeNotice('')
    try {
      await apiClient.post(`/fees/accounts/${feeAdjustmentAccount}/adjustments`, {
        amount: Number(feeAdjustmentAmount), label: feeAdjustmentLabel, reason: feeAdjustmentReason,
      })
      setFeeNotice('Student fee adjustment saved. The outstanding balance has been recalculated.')
      setFeeAdjustmentAmount(''); setFeeAdjustmentReason('')
      await refreshFees()
    } catch (error) { setFeeError(error.response?.data?.message || 'Could not save the fee adjustment.') }
    finally { setFeeBusy(false) }
  }

  const recordOfflinePayment = async (event) => {
    event.preventDefault()
    setFeeBusy(true); setFeeError(''); setFeeNotice('')
    try {
      await apiClient.post('/fees/payments/offline', {
        accountId: feePaymentAccount, instalmentId: feePaymentInstalment, amount: Number(feePaymentAmount),
        offlineMethod: feePaymentMethod, reference: feePaymentReference,
      })
      setFeeNotice('Payment recorded and sent for verification. It will count as collected after verification.')
      setFeePaymentAmount(''); setFeePaymentReference('')
      setFeePaymentSearch(''); setFeePaymentResults([]); setSelectedFeePaymentAccount(null); setFeePaymentAccount(''); setFeePaymentInstalment('')
      await refreshFees()
      setFeeTab('Payments')
    } catch (error) { setFeeError(error.response?.data?.message || 'Could not record this payment.') }
    finally { setFeeBusy(false) }
  }

  const printFeeReceipt = async (paymentId) => {
    const receiptWindow = window.open('', '_blank', 'width=720,height=800')
    if (!receiptWindow) { setFeeError('Allow pop-ups to print or save the receipt.'); return }
    try {
      const response = await apiClient.get(`/fees/payments/${paymentId}/receipt`)
      const receipt = response.data
      const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
      receiptWindow.document.write(`<!doctype html><html><head><title>Fee receipt ${escapeHtml(receipt.receiptNumber)}</title><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:15px Arial,sans-serif;color:#111;padding:36px;max-width:700px;margin:auto}header{border-bottom:2px solid #111;padding-bottom:18px;margin-bottom:24px}h1{font-size:24px;margin:0 0 6px}p{color:#555}.row{display:flex;justify-content:space-between;gap:20px;padding:13px 0;border-bottom:1px solid #ddd}.amount{font-size:24px;font-weight:800;margin-top:20px}.foot{margin-top:30px;color:#666;font-size:12px}@media print{button{display:none}body{padding:0}}</style></head><body><header><h1>School Fee Receipt</h1><p>Payment confirmation</p></header><div class="row"><span>Receipt number</span><strong>${escapeHtml(receipt.receiptNumber)}</strong></div><div class="row"><span>Student</span><strong>${escapeHtml(receipt.student)}</strong></div><div class="row"><span>Payment date</span><strong>${escapeHtml(new Date(receipt.paidAt).toLocaleString('en-IN'))}</strong></div><div class="row"><span>Payment method</span><strong>${escapeHtml(receipt.method)}</strong></div><div class="row"><span>Reference</span><strong>${escapeHtml(receipt.reference || '—')}</strong></div><div class="amount">Amount received: ${escapeHtml(new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(receipt.amount || 0)))}</div><p class="foot">This receipt represents a verified payment record. Keep it for your records.</p><button onclick="window.print()">Print / Save as PDF</button><script>window.onload=()=>window.print()</script></body></html>`)
      receiptWindow.document.close()
    } catch (error) {
      receiptWindow.close()
      setFeeError(error.response?.data?.message || 'Receipt could not be loaded.')
    }
  }

  const verifyOfflinePayment = async (paymentId, action = 'verify') => {
    setFeeBusy(true); setFeeError(''); setFeeNotice('')
    try {
      await apiClient.post(`/fees/payments/${paymentId}/${action}`, action === 'reject' ? { reason: 'Rejected by finance team' } : {})
      setFeeNotice(action === 'verify' ? 'Payment verified and receipt generated.' : 'Payment rejected. It has not been counted as collected.')
      await refreshFees()
    } catch (error) { setFeeError(error.response?.data?.message || 'Could not update the payment status.') }
    finally { setFeeBusy(false) }
  }

  const payOnline = async (account, instalment) => {
    setFeeError(''); setFeeNotice('')
    try {
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script')
          script.src = 'https://checkout.razorpay.com/v1/checkout.js'
          script.onload = resolve; script.onerror = reject
          document.body.appendChild(script)
        })
      }
      const amount = window.prompt(`Enter amount to pay for ${instalment.name} (remaining ₹${Number(instalment.balance).toFixed(2)}):`, String(instalment.balance))
      if (amount === null) return
      const orderResponse = await apiClient.post('/fees/payments/online/order', { accountId: account._id, instalmentId: instalment._id, amount: Number(amount) })
      const { keyId, order, paymentId } = orderResponse.data
      const checkout = new window.Razorpay({
        key: keyId, order_id: order.id, amount: order.amount, currency: order.currency,
        name: 'School Fees', description: instalment.name, prefill: { name: user?.name },
        handler: async (response) => {
          try {
            await apiClient.post('/fees/payments/online/verify', { paymentId, razorpay_order_id: response.razorpay_order_id, razorpay_payment_id: response.razorpay_payment_id, razorpay_signature: response.razorpay_signature })
            setFeeNotice('Online payment verified successfully. Your receipt is ready.')
            await refreshFees()
          } catch (error) { setFeeError(error.response?.data?.message || 'Payment verification failed. Please contact the school finance office.') }
        },
        modal: { ondismiss: () => setFeeNotice('Checkout closed. No payment was marked as successful.') },
        theme: { color: '#171717' },
      })
      checkout.open()
    } catch (error) { setFeeError(error.response?.data?.message || 'Online checkout could not start. The school may need to configure its gateway keys.') }
  }

  const renderFees = () => {
    const financeRoles = ['principal', 'accountant'].includes(user?.role)
    const activeTab = financeRoles ? feeTab : feeTab === 'Overview' ? 'My fee account' : feeTab
    const accounts = feeData.accounts || []
    const payments = feeData.payments || []
    const visiblePayments = payments.filter((payment) => {
      const matchesSearch = !feeSearch.trim() || [payment.student?.name, payment.receiptNumber, payment.reference, payment.gatewayOrderId, payment.status, payment.offlineMethod].some((value) => String(value || '').toLowerCase().includes(feeSearch.trim().toLowerCase()))
      if (!matchesSearch) return false
      if (feeMethodFilter !== 'all' && (feeMethodFilter === 'online' ? payment.method !== 'online' : payment.method !== 'offline' || payment.offlineMethod !== feeMethodFilter)) return false
      const paymentDate = new Date(payment.verifiedAt || payment.createdAt)
      if (feeFromDate && paymentDate < new Date(`${feeFromDate}T00:00:00`)) return false
      if (feeToDate && paymentDate > new Date(`${feeToDate}T23:59:59`)) return false
      if (feePeriod === 'all') return true
      const now = new Date()
      return paymentDate.getFullYear() === now.getFullYear() && paymentDate.getMonth() === now.getMonth()
    })
    const summary = feeData.summary || {}
    const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0))
    const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
    const visibleAccounts = accounts.filter((account) => {
      const studentName = account.student?.name || ''
      const className = account.class?.name || ''
      const statusMatch = feeStatusFilter === 'all' || account.instalments?.some((item) => item.status === feeStatusFilter)
      const classMatch = feeClassFilter === 'all' || String(account.class?._id || account.class) === String(feeClassFilter)
      const sectionMatch = feeSectionFilter === 'all' || String(account.section?._id || account.section) === String(feeSectionFilter)
      return statusMatch && classMatch && sectionMatch && [studentName, className, account.section?.name, account.feeStructure?.name, account.student?.email].some((value) => String(value || '').toLowerCase().includes(feeSearch.trim().toLowerCase()))
    })
    const activeAccount = selectedFeePaymentAccount || accounts.find((item) => String(item._id) === String(feePaymentAccount)) || null
    const pendingPayments = payments.filter((payment) => payment.status === 'pending_verification')
    const statusLabel = (value) => ({ pending: 'Pending', partial: 'Partially paid', paid: 'Paid', overdue: 'Overdue', pending_verification: 'Awaiting verification', pending_gateway: 'Payment pending', verified: 'Verified', rejected: 'Rejected', reversed: 'Reversed' }[value] || value || '—')
    const empty = (title, description) => <div className="fee-empty-state"><div className="fee-empty-icon"><CreditCard size={23} /></div><strong>{title}</strong><p>{description}</p></div>
    const accountTable = (rows) => rows.length ? <div className="fee-table-wrap"><table className="fee-table"><thead><tr><th>Student</th><th>Class</th><th>Fee structure</th><th>Assigned</th><th>Paid</th><th>Balance</th><th>Instalments</th></tr></thead><tbody>{rows.map((account) => <tr key={account._id}><td><strong>{account.student?.name || 'Student'}</strong><small>{account.student?.email || ''}</small></td><td>{account.class?.name || '—'} {account.section?.name || ''}</td><td>{account.feeStructure?.name || 'Fee account'}</td><td>{money(account.totalAmount)}</td><td>{money(account.paidAmount)}</td><td><strong>{money(account.balance)}</strong></td><td>{account.instalments?.filter((item) => item.balance > 0).length || 0} due</td></tr>)}</tbody></table></div> : empty('No fee accounts yet', financeRoles ? 'Create a fee structure, then assign it to a student. No sample students or balances are shown.' : 'The school has not assigned a fee structure to your account yet.')
    const paymentTable = (rows) => rows.length ? <div className="fee-table-wrap"><table className="fee-table"><thead><tr><th>Receipt / Reference</th><th>Student</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map((payment) => <tr key={payment._id}><td><strong>{payment.receiptNumber || payment.gatewayOrderId || 'Awaiting receipt'}</strong><small>{payment.reference || 'No reference'}</small></td><td>{payment.student?.name || 'Student'}</td><td>{date(payment.verifiedAt || payment.createdAt)}</td><td>{payment.method === 'online' ? 'Online' : String(payment.offlineMethod || 'Offline').replace('_', ' ')}</td><td>{money(payment.amount)}</td><td><span className="fee-status">{statusLabel(payment.status)}</span></td><td>{payment.status === 'pending_verification' && financeRoles ? <div className="fee-row-actions"><button type="button" disabled={feeBusy} onClick={() => verifyOfflinePayment(payment._id, 'verify')}>Verify</button><button type="button" className="fee-reject" disabled={feeBusy} onClick={() => verifyOfflinePayment(payment._id, 'reject')}>Reject</button></div> : payment.status === 'verified' ? <button type="button" onClick={() => printFeeReceipt(payment._id)}>Print receipt</button> : '—'}</td></tr>)}</tbody></table></div> : empty('No payment records', 'Recorded payments will appear here. Only verified payments count towards collected fees.')
    return <div className="fees-workspace fees-stage-two">
      {(!financeRoles || activeTab !== 'Overview') &&       <section className="fee-workspace-intro"><div><span className="variant-kicker">{financeRoles ? 'SCHOOL FINANCE' : 'FAMILY FEE PORTAL'}</span><h2>{financeRoles ? 'Fees, instalments and payment records' : 'Your fee account and instalments'}</h2><p>{financeRoles ? 'Configure class-wise instalments, assign fees, verify payments and issue receipts.' : 'Review each instalment, due date, remaining balance and confirmed payment.'}</p></div><div className="fee-workspace-intro-actions"><div className="fee-data-state"><span className="fee-state-dot" /> {feeLoading ? 'Loading finance data…' : feeError ? 'Connection needs attention' : 'Live finance records'}</div><button type="button" className="fee-outline-button" disabled={feeLoading || feeBusy} onClick={() => refreshFees().catch((error) => setFeeError(error.response?.data?.message || 'Could not refresh finance data.'))}>Refresh data</button></div></section>}
      {feeError && <div className="fee-feedback fee-feedback-error" role="alert">{feeError}<button type="button" onClick={() => setFeeError('')}>Dismiss</button></div>}
      {feeNotice && <div className="fee-feedback" role="status">{feeNotice}<button type="button" onClick={() => setFeeNotice('')}>Dismiss</button></div>}{financeRoles && !feeLoading && !feeError && (!feeOptions.academicYears.length || !feeOptions.classes.length || !feeStudents.length) && <div className="fee-feedback fee-setup-guidance" role="status"><strong>Setup required before fees can be assigned.</strong><span>{!feeOptions.academicYears.length ? ' No academic year is configured for this school.' : ''}{feeOptions.academicYears.length && !feeOptions.classes.length ? ' No classes are configured for the selected academic year.' : ''}{!feeStudents.length ? ' No active student enrollments were found.' : ''} Open Academic Setup and create the academic year, classes/sections, then enroll students. Return here and select Refresh data. The fee module will not create fake records.</span></div>}
      {financeRoles && <section className="fee-pulse-grid"><article><span>Fees assigned</span><strong>{feeData.available ? money(summary.feesAssigned) : '—'}</strong><small>Assigned fee accounts</small></article><article><span>Collected</span><strong>{feeData.available ? money(summary.collected) : '—'}</strong><small>Verified payments only</small></article><article><span>Outstanding</span><strong>{feeData.available ? money(summary.outstanding) : '—'}</strong><small>Remaining account balances</small></article><article><span>Overdue accounts</span><strong>{feeData.available ? Number(summary.overdueAccounts || 0) : '—'}</strong><small>Past-due instalments with balance</small></article></section>}
      {financeRoles && activeTab === 'Overview' && <section className="fee-management-home">
        <header className="fee-management-heading"><div><span className="variant-kicker">SCHOOL FINANCE</span><h2>Fees &amp; Payments</h2><p>Manage class fees, instalment plans, payment checks and student concessions.</p></div><div className="fee-management-actions"><label>Academic Year<select value={feeYear} onChange={(event) => setFeeYear(event.target.value)}>{feeOptions.academicYears.map((year) => <option key={year._id} value={year._id}>{year.name}</option>)}</select></label><button type="button" className="fee-primary-button" onClick={() => { setFeePeriod('all'); setFeeTab('Payments') }}><Plus size={16} /> Collect Payment</button></div></header>
        <div className="fee-management-columns">
          <section className="fee-management-panel"><header><Layers3 size={22} /><div><h3>Fee Management</h3><p>Set class fees and manage student receipts.</p></div></header><div className="fee-management-cards">
            <button type="button" className="fee-management-card fee-card-structure" onClick={() => setFeeTab('Fee structure')}><Tag size={25} /><strong>Fee Structure <ChevronRight size={18} /></strong><span>Create and manage class-wise fee plans and fee components.</span></button>
            <button type="button" className="fee-management-card fee-card-instalments" onClick={() => setFeeTab('Instalments')}><CalendarDays size={25} /><strong>Instalments <ChevronRight size={18} /></strong><span>Choose instalment count, amount and due dates for each class plan.</span></button>
            <button type="button" className="fee-management-card fee-card-receipts" onClick={() => { setFeePeriod('all'); setFeeTab('Receipts') }}><FileCheck2 size={25} /><strong>Receipts <ChevronRight size={18} /></strong><span>View verified payment receipts, then download or print them.</span></button>
          </div></section>
          <section className="fee-management-panel fee-operations-panel"><header><Settings2 size={22} /><div><h3>Fee Operations</h3><p>Handle payments and student-specific fee changes.</p></div></header><div className="fee-operation-list">
            <button type="button" onClick={() => { setFeePeriod('all'); setFeeTab('Payments') }}><Wallet size={21} /><span><strong>Payment Verification</strong><small>Record and verify cash, bank, UPI and cheque payments.</small></span><ChevronRight size={18} /></button>
            <button type="button" onClick={() => setFeeTab('Fee Adjustment')}><Tag size={21} /><span><strong>Fee Adjustment</strong><small>Apply scholarship, concession, waiver or additional charges.</small></span><ChevronRight size={18} /></button>
          </div></section>
        </div>

        )
      }
      if (moduleKey === 'my-students' && user?.role === 'teacher') {
        const sectionKey = (item) => String(item.section?._id || item.section || '')
        const classKey = (item) => String(item.class?._id || item.class || '')
        const assignedPairs = new Map()
        teacherAssignments.forEach((assignment) => {
          const classId = classKey(assignment)
          const sectionId = sectionKey(assignment)
          if (!classId || !sectionId) return
          const key = `${classId}::${sectionId}`
          if (!assignedPairs.has(key)) assignedPairs.set(key, {
            key, classId, sectionId,
            className: assignment.class?.name ? `Class ${assignment.class.name}` : 'Assigned class',
            sectionName: assignment.section?.name || 'Section',
          })
        })
        const assignedSections = [...assignedPairs.values()]
        const assignedClassOptions = [...new Map(assignedSections.map((item) => [item.classId, { id: item.classId, label: item.className }])).values()]
        const availableSections = assignedSections.filter((item) => selectedStudentClass === 'all' || item.classId === selectedStudentClass)
        const visibleSections = availableSections.filter((item) => selectedStudentSection === 'all' || item.sectionId === selectedStudentSection)
        const eligibleEnrollments = teacherEnrollments.filter((enrollment) => assignedPairs.has(`${classKey(enrollment)}::${sectionKey(enrollment)}`))
        const studentRecords = eligibleEnrollments.map((enrollment) => {
          const pair = assignedPairs.get(`${classKey(enrollment)}::${sectionKey(enrollment)}`)
          const student = enrollment.student || {}
          return {
            id: String(enrollment._id || student._id || `${student.name}-${pair?.key}`),
            name: student.name || student.fullName || 'Student record',
            roll: enrollment.rollNumber || enrollment.rollNo || student.rollNumber || student.rollNo || '—',
            classId: pair?.classId || classKey(enrollment),
            className: pair?.className || 'Assigned class',
            sectionId: pair?.sectionId || sectionKey(enrollment),
            sectionName: pair?.sectionName || 'Section',
            status: enrollment.status || 'Enrolled',
          }
        }).filter((student) => {
          const matchesClass = selectedStudentClass === 'all' || student.classId === selectedStudentClass
          const matchesSection = selectedStudentSection === 'all' || student.sectionId === selectedStudentSection
          const matchesTab = studentTab === 'all' || `${student.classId}::${student.sectionId}` === studentTab
          const matchesQuery = !query.trim() || [student.name, student.roll, student.className, student.sectionName].some((value) => String(value).toLowerCase().includes(query.trim().toLowerCase()))
          return matchesClass && matchesSection && matchesTab && matchesQuery
        })
        const selectedClassLabel = assignedClassOptions.find((item) => item.id === selectedStudentClass)?.label
        return (
          <section className="my-students-workspace">
            <div className="my-students-metrics">
              <article><span className="my-students-metric-icon"><BookOpen size={20} /></span><div><strong>{assignedClassOptions.length}</strong><span>Assigned classes</span></div></article>
              <article><span className="my-students-metric-icon"><Users size={20} /></span><div><strong>{assignedSections.length}</strong><span>Assigned sections</span></div></article>
              <article><span className="my-students-metric-icon"><Users size={20} /></span><div><strong>{studentRecords.length}</strong><span>Students in assigned sections</span></div></article>
              <article><span className="my-students-metric-icon"><BookOpen size={20} /></span><div><strong>{visibleSections.length}</strong><span>Available sections</span></div></article>
            </div>
            <div className="my-students-filters">
              <label className="my-students-search"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search student name or roll number..." /></label>
              <label><span>CLASS</span><select value={selectedStudentClass} onChange={(event) => { setSelectedStudentClass(event.target.value); setSelectedStudentSection('all'); setStudentTab('all') }}><option value="all">All assigned classes</option>{assignedClassOptions.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
              <label><span>SECTION</span><select value={selectedStudentSection} onChange={(event) => { setSelectedStudentSection(event.target.value); setStudentTab('all') }}><option value="all">All assigned sections</option>{availableSections.map((item) => <option value={item.sectionId} key={item.sectionId}>{item.sectionName}</option>)}</select></label>
            </div>
            <div className="my-students-register">
              <header className="my-students-register-head"><div><span className="my-students-eyebrow">STUDENT LIST</span><h2>{selectedClassLabel ? `${selectedClassLabel} students` : 'Students in my assigned sections'}</h2><p>Choose a class and section to view only the students assigned to your teaching load.</p></div><span className="my-students-record-count">{studentRecords.length} {studentRecords.length === 1 ? 'record' : 'records'}</span></header>
              {teacherLoading ? <div className="my-students-empty">Loading your assigned students…</div> : teacherLoadError ? <div className="my-students-empty">{teacherLoadError}</div> : studentRecords.length ? (
                <div className="my-students-table-wrap"><table className="my-students-table"><thead><tr><th>STUDENT NAME</th><th>CLASS</th><th>SECTION</th><th>ENROLLMENT</th></tr></thead><tbody>{studentRecords.map((student) => <tr key={student.id}><td><strong>{student.name}</strong></td><td>{student.className}</td><td>{student.sectionName}</td><td><span className="my-students-status">{student.status}</span></td></tr>)}</tbody></table></div>
              ) : <div className="my-students-empty"><Users size={27} /><strong>No students found</strong><p>There are no enrolled students in this assigned class and section, or your search has no matches.</p></div>}
              <footer className="my-students-register-foot">Showing {studentRecords.length} {studentRecords.length === 1 ? 'student' : 'students'} from your assigned class sections.</footer>
            </div>
          </section>
        )
      }
      if (['students', 'my-students'].includes(moduleKey)) {
        return <section className="module-variant-panel directory-full-panel"><VariantHeader kicker="MY TEACHING" title="Students in my assigned sections" description="This list is limited to classes and sections assigned to your teacher account." chip={`${filteredRows.length} records`} /><DataTable columns={module.columns} rows={filteredRows} /></section>
      }
      return <section className="module-variant-panel teacher-record-state"><strong>No live records available here yet</strong><span>Demo records are hidden for teacher accounts. This section will show information once its school workflow is connected.</span></section>
    }
    if (moduleKey === 'timetable') return renderTimetable()
    if (moduleKey === 'attendance') return renderAttendance()
    if (moduleKey === 'fees') return renderFees()
    if (moduleKey === 'payroll') return renderFinance()
    if (moduleKey === 'reports') return renderReports()
    if (['assignments', 'exams', 'results'].includes(moduleKey)) return renderAssessment()
    if (moduleKey === 'children') return renderChildren()
    if (moduleKey === 'profile') return renderProfile()
    if (['notices', 'events'].includes(moduleKey)) return renderCommunication()
    if (moduleKey === 'subjects') return renderSubjects()
    if (moduleKey === 'classes') return renderCardBoard()
    if (['students', 'teachers', 'my-classes', 'my-students'].includes(moduleKey)) return renderDirectory()
    return renderDefault()
  }

  return (
    <div className={`module-page ${user?.role === 'teacher' ? 'teacher-module-page' : ''} module-${moduleKey.replace(/[^a-z0-9]+/gi, '-')}`}>
      <div className="module-heading"><div className="module-heading-copy"><div className="eyebrow">{module.eyebrow}</div><div className="module-title-line"><div className="module-title-icon"><Icon size={22} /></div><div><h1>{module.title}</h1><p>{module.description}</p></div></div></div>
        <div className="module-heading-actions">{user?.role !== 'teacher' && <button className="icon-button" type="button" aria-label="More options"><MoreHorizontal size={18} /></button>}{actions[0] && <button className="primary-button module-add" type="button"><Plus size={16} />{actions[0]}</button>}</div>
      </div>
      <div className="module-stats">{(moduleKey === 'profile' ? [['Account', profileLoading ? 'Loading…' : 'Active', ''], ['Role', user?.roleLabel || user?.role || 'Member', ''], ['Email', profileForm.email ? 'On file' : 'Unavailable', ''], ['Password', 'Protected', '']] : module.stats).map(([label, value, trend]) => <div className="module-stat" key={label}><span>{label}</span><strong>{value}</strong>{trend && <small className={trend.startsWith('-') ? 'negative' : 'positive'}>{trend.startsWith('-') ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}{trend.replace('-', '')}</small>}</div>)}</div>
      {searchable && <div className="module-toolbar"><div className="module-search"><Search size={17} /><input value={moduleKey === 'fees' ? feeSearch : query} onChange={(event) => moduleKey === 'fees' ? setFeeSearch(event.target.value) : setQuery(event.target.value)} placeholder={moduleKey === 'fees' ? 'Search student, class, fee plan or payment...' : `Search ${module.title.toLowerCase()}...`} /></div><div className="toolbar-actions"><button type="button" className="secondary-button" onClick={() => moduleKey === 'fees' ? setFeeFiltersOpen((open) => !open) : undefined}><SlidersHorizontal size={15} /> Filters</button><button type="button" className="secondary-button" onClick={() => moduleKey === 'fees' ? setFeePeriod((period) => period === 'this-month' ? 'all' : 'this-month') : undefined}>{moduleKey === 'fees' && feePeriod === 'all' ? 'All time' : 'This month'}</button></div></div>}{moduleKey === 'fees' && feeFiltersOpen && <div className="fee-global-filter-panel">{['principal', 'accountant'].includes(user?.role) && <><label>Class<select value={feeClassFilter} onChange={(event) => { setFeeClassFilter(event.target.value); setFeeSectionFilter('all') }}><option value="all">All classes</option>{feeOptions.classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label><label>Section<select value={feeSectionFilter} onChange={(event) => setFeeSectionFilter(event.target.value)}><option value="all">All sections</option>{feeOptions.sections.filter((item) => feeClassFilter === 'all' || String(item.class?._id || item.class) === String(feeClassFilter)).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label><label>Instalment status<select value={feeStatusFilter} onChange={(event) => setFeeStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="pending">Pending</option><option value="partial">Partially paid</option><option value="overdue">Overdue</option><option value="paid">Paid</option></select></label></>}<label>Payment method<select value={feeMethodFilter} onChange={(event) => setFeeMethodFilter(event.target.value)}><option value="all">All methods</option><option value="online">Online</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank_transfer">Bank transfer</option><option value="cheque">Cheque</option></select></label><label>From date<input type="date" value={feeFromDate} onChange={(event) => setFeeFromDate(event.target.value)} /></label><label>To date<input type="date" value={feeToDate} onChange={(event) => setFeeToDate(event.target.value)} /></label><span>{feePeriod === 'this-month' ? 'Payment register is limited to the current month.' : 'Showing payment records across all dates.'}</span><button type="button" onClick={() => { setFeeStatusFilter('all'); setFeeClassFilter('all'); setFeeSectionFilter('all'); setFeeMethodFilter('all'); setFeeFromDate(''); setFeeToDate(''); setFeeSearch(''); setFeePeriod('this-month') }}>Reset filters</button></div>}
      {renderBody()}
    </div>
  )
}

export default ModulePage
