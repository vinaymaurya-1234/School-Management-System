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
            <button type="button" onClick={() => setFeeTab('Fee Settings')}><Settings2 size={21} /><span><strong>Fee Settings</strong><small>Review academic year, fee categories and accepted methods.</small></span><ChevronRight size={18} /></button>
          </div></section>
        </div>
        <section className="fee-option-guide"><h3><CheckCircle2 size={18} /> What does each option do?</h3><div>
          <article><Tag size={19} /><strong>Fee Structure</strong><p>Set the total fee and components for each class. Enrolled students are assigned automatically.</p></article>
          <article><CalendarDays size={19} /><strong>Instalments</strong><p>Set the number of instalments, their amounts and payment due dates.</p></article>
          <article><FileCheck2 size={19} /><strong>Receipts</strong><p>Find verified receipts and download or print a payment copy.</p></article>
          <article><Wallet size={19} /><strong>Payment Verification</strong><p>Record payments and approve or reject pending offline transactions.</p></article>
          <article><Tag size={19} /><strong>Fee Adjustment</strong><p>Increase or reduce one student's payable fee with a recorded reason.</p></article>
          <article><Settings2 size={19} /><strong>Fee Settings</strong><p>Review the active academic year, fee categories and payment methods.</p></article>
        </div></section>
      </section>}
      {financeRoles && activeTab !== 'Overview' && <div className="fee-subpage-back"><button type="button" onClick={() => setFeeTab('Overview')}><ArrowLeft size={16} /> Back to Fees &amp; Payments</button><span>{activeTab}</span></div>}
      {activeTab === 'Fee Records' && financeRoles && <section className="module-variant-panel fee-ledger-panel fee-records-panel">
        <VariantHeader kicker="FEE COLLECTION REGISTER" title="Payment history" description="A date-wise register of student fee payments. Verified payments are shown by default; older records are available through pagination." chip={`${feeRecordPagination.total} records`} />
        <div className="fee-record-filters">
          <label className="fee-record-search"><span>Search student / receipt</span><input value={feeRecordSearch} onChange={(event) => { setFeeRecordSearch(event.target.value); setFeeRecordPage(1) }} placeholder="Student name, admission no. or receipt ID" /></label>
          <label><span>Status</span><select value={feeRecordStatus} onChange={(event) => { setFeeRecordStatus(event.target.value); setFeeRecordPage(1) }}><option value="verified">Verified</option><option value="all">All statuses</option><option value="pending_verification">Pending verification</option><option value="pending_gateway">Pending online</option><option value="rejected">Rejected</option><option value="reversed">Reversed</option></select></label>
          <label><span>Payment method</span><select value={feeRecordMethod} onChange={(event) => { setFeeRecordMethod(event.target.value); setFeeRecordPage(1) }}><option value="all">All methods</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank_transfer">Bank transfer</option><option value="cheque">Cheque</option></select></label>
          <label><span>Class</span><select value={feeRecordClass} onChange={(event) => { setFeeRecordClass(event.target.value); setFeeRecordPage(1) }}><option value="all">All classes</option>{feeOptions.classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
          <label><span>From date</span><input type="date" value={feeRecordFrom} onChange={(event) => { setFeeRecordFrom(event.target.value); setFeeRecordPage(1) }} /></label>
          <label><span>To date</span><input type="date" value={feeRecordTo} onChange={(event) => { setFeeRecordTo(event.target.value); setFeeRecordPage(1) }} /></label>
        </div>
        {feeRecordLoading ? <p className="fee-loading-note">Loading payment records…</p> : feeRecordRows.length ? <>
          <div className="fee-record-table-wrap"><table className="fee-record-table"><thead><tr><th>Payment date</th><th>Student</th><th>Class</th><th>Amount</th><th>Method</th><th>Status</th></tr></thead>
            <tbody>{feeRecordRows.map((payment) => <tr key={payment._id}>
              <td><strong>{date(payment.paymentDate)}</strong><small>{payment.paymentDate ? new Date(payment.paymentDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'}</small></td>
              <td><strong>{payment.student?.name || 'Student record'}</strong><small>{payment.admissionNumber ? `Admission ${payment.admissionNumber}` : '—'}</small></td>
              <td><span className="fee-record-class-value">{[payment.account?.class?.name, payment.account?.section?.name].filter(Boolean).join(' - ') || '—'}</span></td>
              <td><strong>{money(payment.amount)}</strong></td>
              <td>{payment.method === 'online' ? 'Online' : String(payment.offlineMethod || '—').replaceAll('_', ' ')}</td>
              <td><span className={`fee-record-status ${payment.status === 'verified' ? 'is-verified' : payment.status === 'rejected' || payment.status === 'reversed' ? 'is-rejected' : 'is-pending'}`}>{String(payment.status || '').replaceAll('_', ' ')}</span></td>
            </tr>)}</tbody></table></div>
          <div className="fee-record-pagination"><span>Showing {(feeRecordPage - 1) * 25 + 1}–{Math.min(feeRecordPage * 25, feeRecordPagination.total)} of {feeRecordPagination.total}</span><div><button type="button" disabled={feeRecordPage <= 1} onClick={() => setFeeRecordPage((page) => Math.max(1, page - 1))}>Previous</button><strong>Page {feeRecordPage} of {Math.max(1, feeRecordPagination.totalPages)}</strong><button type="button" disabled={feeRecordPage >= feeRecordPagination.totalPages} onClick={() => setFeeRecordPage((page) => page + 1)}>Next</button></div></div>
        </> : <div className="module-no-results">No payment records match these filters.</div>}
      </section>}
      {activeTab === 'Fee structure' && financeRoles && <section className="module-variant-panel fee-ledger-panel">{(!feeOptions.academicYears.length || !feeOptions.classes.filter((item) => !feeYear || String(item.academicYear?._id || item.academicYear) === String(feeYear)).length) && <div className="fee-feedback fee-setup-guidance"><strong>Academic setup is incomplete.</strong><span>{!feeOptions.academicYears.length ? 'Create an academic year first.' : 'Create at least one class under the selected academic year.'} Fee plans are linked to real academic-year and class records, so these options cannot be safely fabricated.</span></div>}<VariantHeader kicker="FEE CONFIGURATION" title="Create a class fee plan" description="Save a class-wise fee plan. Its instalments are configured here and existing enrolled students receive their fee accounts automatically." chip={`${feeStructures.length} structures`} /><form className="fee-form" onSubmit={submitFeeStructure}><div className="fee-form-grid"><label>Academic year<select required disabled={Boolean(editingFeeStructureId)} value={feeYear} onChange={(event) => { setFeeYear(event.target.value); setFeeClass('') }}><option value="">Select academic year</option>{feeOptions.academicYears.map((year) => <option key={year._id} value={year._id}>{year.name}{year.isActive ? ' · Active' : ''}</option>)}</select></label><label>Class<select required disabled={Boolean(editingFeeStructureId)} value={feeClass} onChange={(event) => setFeeClass(event.target.value)}><option value="">Select class</option>{feeOptions.classes.filter((item) => !feeYear || String(item.academicYear?._id || item.academicYear) === String(feeYear)).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label><label className="fee-form-wide">Fee plan name<input required value={feeStructureName} onChange={(event) => setFeeStructureName(event.target.value)} placeholder="e.g. Standard annual fee" /></label></div><div className="fee-form-section"><div><h3>Fee components</h3><p>Enter the real amounts configured by your school.</p></div><button type="button" className="fee-outline-button" onClick={() => setFeeComponents((items) => [...items, { name: '', amount: '' }])}>+ Add component</button></div>{feeComponents.map((item, index) => <div className="fee-repeat-row" key={index}><input aria-label="Component name" required placeholder="Component name" value={item.name} onChange={(event) => setFeeComponents((items) => items.map((row, i) => i === index ? { ...row, name: event.target.value } : row))} /><input aria-label="Component amount" required type="number" min="0.01" step="0.01" placeholder="Amount ₹" value={item.amount} onChange={(event) => setFeeComponents((items) => items.map((row, i) => i === index ? { ...row, amount: event.target.value } : row))} />{feeComponents.length > 1 && <button type="button" aria-label="Remove component" onClick={() => setFeeComponents((items) => items.filter((_, i) => i !== index))}>Remove</button>}</div>)}<div className="fee-form-section"><div><h3>Instalment schedule</h3><p>Set a due date and amount for every instalment.</p></div><button type="button" className="fee-outline-button" onClick={() => setFeeInstalments((items) => [...items, { name: `Instalment ${items.length + 1}`, amount: '', dueDate: '' }])}>+ Add instalment</button></div>{feeInstalments.map((item, index) => <div className="fee-repeat-row fee-instalment-row" key={index}><input aria-label="Instalment name" required placeholder="Instalment name" value={item.name} onChange={(event) => setFeeInstalments((items) => items.map((row, i) => i === index ? { ...row, name: event.target.value } : row))} /><input aria-label="Instalment amount" required type="number" min="0.01" step="0.01" placeholder="Amount ₹" value={item.amount} onChange={(event) => setFeeInstalments((items) => items.map((row, i) => i === index ? { ...row, amount: event.target.value } : row))} /><input aria-label="Instalment due date" required type="date" value={item.dueDate} onChange={(event) => setFeeInstalments((items) => items.map((row, i) => i === index ? { ...row, dueDate: event.target.value } : row))} />{feeInstalments.length > 1 && <button type="button" aria-label="Remove instalment" onClick={() => setFeeInstalments((items) => items.filter((_, i) => i !== index))}>Remove</button>}</div>)}<div className="fee-total-line"><span>Components total: <strong>{money(feeComponents.reduce((sum, item) => sum + Number(item.amount || 0), 0))}</strong></span><span>Instalments total: <strong>{money(feeInstalments.reduce((sum, item) => sum + Number(item.amount || 0), 0))}</strong></span></div><button className="fee-primary-button" disabled={feeBusy || (!editingFeeStructureId && feeStructures.some((item) => String(item.class?._id || item.class) === String(feeClass) && String(item.academicYear?._id || item.academicYear) === String(feeYear)))}>{feeBusy ? 'Saving…' : editingFeeStructureId ? 'Update fee structure' : 'Save fee structure'}</button>{editingFeeStructureId && <button type="button" className="fee-outline-button" onClick={() => { setEditingFeeStructureId(''); setFeeStructureName(''); setFeeComponents([{ name: 'Tuition fee', amount: '' }]); setFeeInstalments([{ name: 'Instalment 1', amount: '', dueDate: '' }]) }}>Cancel edit</button>}</form>{!editingFeeStructureId && feeStructures.some((item) => String(item.class?._id || item.class) === String(feeClass) && String(item.academicYear?._id || item.academicYear) === String(feeYear)) && <div className="fee-feedback">A fee plan already exists for this class and academic year. Edit the existing plan below instead of creating another one.</div>}<div className="fee-existing-list"><h3>Existing fee structures</h3>{feeStructures.length ? feeStructures.map((item) => <div className="fee-existing-row" key={item._id}><div><strong>{item.name}</strong><small>{item.class?.name || 'Class'} · {item.academicYear?.name || 'Academic year'} · {item.instalments?.length || 0} instalments</small></div><strong>{money(item.totalAmount)}</strong><button type="button" className="fee-outline-button" onClick={() => { setEditingFeeStructureId(item._id); setFeeYear(item.academicYear?._id || item.academicYear); setFeeClass(item.class?._id || item.class); setFeeStructureName(item.name); setFeeComponents((item.components || []).map((row) => ({ name: row.name, amount: String(row.amount) }))); setFeeInstalments((item.instalments || []).map((row) => ({ name: row.name, amount: String(row.amount), dueDate: row.dueDate ? new Date(row.dueDate).toISOString().slice(0, 10) : '' }))); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Edit</button></div>) : <p>No fee structures configured yet.</p>}</div></section>}
      {activeTab === 'Instalments' && financeRoles && <section className="module-variant-panel fee-ledger-panel">
        <VariantHeader kicker="INSTALMENT PLANNER" title="Set class instalments" description="Choose a saved class fee structure, then set the instalment count, amounts and due dates. The instalment total must match the class fee." chip="Class-wise plan" />
        <form className="fee-form" onSubmit={saveFeeInstalments}>
          <label>Fee structure<select required value={feeInstallmentStructureId} onChange={(event) => { const id = event.target.value; setFeeInstallmentStructureId(id); const selected = feeStructures.find((item) => String(item._id) === String(id)); setFeeInstallmentRows((selected?.instalments || []).map((item) => ({ name: item.name, amount: String(item.amount), dueDate: item.dueDate ? new Date(item.dueDate).toISOString().slice(0, 10) : '' }))) }}><option value="">Select class fee structure</option>{feeStructures.map((item) => <option key={item._id} value={item._id}>{item.class?.name || 'Class'} · {item.name} · {money(item.totalAmount)}</option>)}</select></label>
          {feeInstallmentStructureId && <><div className="fee-form-section"><div><h3>Instalment schedule</h3><p>Example: ₹50,000 can be split into 4 instalments of ₹12,500, or custom amounts.</p></div><button type="button" className="fee-outline-button" onClick={() => setFeeInstallmentRows((items) => [...items, { name: `Instalment ${items.length + 1}`, amount: '', dueDate: '' }])}>+ Add instalment</button></div>
            {feeInstallmentRows.map((item, index) => <div className="fee-repeat-row fee-instalment-row" key={index}><input required aria-label="Instalment name" value={item.name} onChange={(event) => setFeeInstallmentRows((items) => items.map((row, i) => i === index ? { ...row, name: event.target.value } : row))} placeholder={`Instalment ${index + 1}`} /><input required type="number" min="0.01" step="0.01" aria-label="Instalment amount" value={item.amount} onChange={(event) => setFeeInstallmentRows((items) => items.map((row, i) => i === index ? { ...row, amount: event.target.value } : row))} placeholder="Amount ₹" /><input required type="date" aria-label="Instalment due date" value={item.dueDate} onChange={(event) => setFeeInstallmentRows((items) => items.map((row, i) => i === index ? { ...row, dueDate: event.target.value } : row))} />{feeInstallmentRows.length > 1 && <button type="button" onClick={() => setFeeInstallmentRows((items) => items.filter((_, i) => i !== index))}>Remove</button>}</div>)}
            <div className="fee-total-line"><span>Plan total: <strong>{money(feeStructures.find((item) => String(item._id) === String(feeInstallmentStructureId))?.totalAmount)}</strong></span><span>Instalments total: <strong>{money(feeInstallmentRows.reduce((sum, item) => sum + Number(item.amount || 0), 0))}</strong></span></div>
            <button className="fee-primary-button" disabled={feeBusy}>{feeBusy ? 'Saving…' : 'Save instalment plan'}</button>
          </>}
        </form>
        {!feeStructures.length && empty('No class fee structures yet', 'Create a fee structure first. Its instalment schedule can then be adjusted here.')}
      </section>}
      {activeTab === 'Fee Adjustment' && financeRoles && <section className="module-variant-panel fee-ledger-panel">
        <VariantHeader kicker="STUDENT FEE ADJUSTMENT" title="Adjust an individual student's fee" description="Record a scholarship, concession, waiver or additional charge with a reason. Use a negative amount to reduce fees and a positive amount to add charges." />
        <form className="fee-form fee-adjustment-form" onSubmit={submitFeeAdjustment}>
          <label>Student fee account<select required value={feeAdjustmentAccount} onChange={(event) => setFeeAdjustmentAccount(event.target.value)}><option value="">Select student</option>{accounts.map((account) => <option key={account._id} value={account._id}>{account.student?.name || 'Student'} · Class {account.class?.name || '—'} · Balance {money(account.balance)}</option>)}</select></label>
          <div className="fee-form-grid"><label>Adjustment type<select value={feeAdjustmentLabel} onChange={(event) => setFeeAdjustmentLabel(event.target.value)}><option>Concession</option><option>Scholarship</option><option>Fee waiver</option><option>Additional charge</option><option>Correction</option></select></label><label>Adjustment amount<input required type="number" step="0.01" value={feeAdjustmentAmount} onChange={(event) => setFeeAdjustmentAmount(event.target.value)} placeholder="Use -5000 to reduce or 500 to add" /></label></div>
          <label>Reason<input required maxLength={300} value={feeAdjustmentReason} onChange={(event) => setFeeAdjustmentReason(event.target.value)} placeholder="Enter the approval or adjustment reason" /></label>
          <button className="fee-primary-button" disabled={feeBusy || !feeAdjustmentAccount}>{feeBusy ? 'Saving…' : 'Save fee adjustment'}</button>
        </form>
        {feeAdjustmentAccount && (() => { const account = accounts.find((item) => String(item._id) === String(feeAdjustmentAccount)); return account ? <div className="fee-adjustment-preview"><span>Current payable <strong>{money(account.totalAmount)}</strong></span><span>Paid <strong>{money(account.paidAmount)}</strong></span><span>Current balance <strong>{money(account.balance)}</strong></span>{(account.adjustments || []).length > 0 && <div className="fee-adjustment-history"><strong>Previous adjustments</strong>{account.adjustments.map((item, index) => <p key={item._id || index}>{item.label}: {money(item.amount)} · {item.reason}</p>)}</div>}</div> : null })()}
      </section>}
      {activeTab === 'Receipts' && financeRoles && <section className="module-variant-panel fee-ledger-panel"><VariantHeader kicker="RECEIPT REGISTER" title="Verified payment receipts" description="Only verified payments have a receipt. Use Print receipt to open the receipt for download or printing." /><div className="fee-receipt-actions"><button type="button" className="fee-outline-button" onClick={() => setFeeTab('Fee Records')}>Open full fee records</button></div>{paymentTable(visiblePayments.filter((item) => item.status === 'verified'))}</section>}
      {activeTab === 'Fee Settings' && financeRoles && <section className="module-variant-panel fee-ledger-panel"><VariantHeader kicker="SCHOOL FINANCE SETTINGS" title="Fee configuration overview" description="These values are read from the school's saved academic and fee records." /><div className="fee-settings-list"><article><strong>Academic years</strong><span>{feeOptions.academicYears.map((item) => item.name).join(', ') || 'No academic year configured'}</span></article><article><strong>Fee categories</strong><span>{[...new Set(feeStructures.flatMap((item) => (item.components || []).map((component) => component.name)))].join(', ') || 'No fee components configured'}</span></article><article><strong>Payment methods</strong><span>Cash · UPI · Bank transfer · Cheque · Online gateway (when configured)</span></article><article><strong>Receipt generation</strong><span>Receipt number is generated only after payment verification.</span></article></div><div className="fee-receipt-actions"><button type="button" className="fee-outline-button" onClick={() => setFeeTab('Fee Records')}>Open fee records</button><button type="button" className="fee-outline-button" onClick={() => setFeeTab('Reports')}>Open reports</button></div></section>}
      {activeTab === 'Student dues' && financeRoles && <section className="module-variant-panel fee-ledger-panel">{(!feeStudents.length || !feeStructures.length) && <div className="fee-feedback fee-setup-guidance"><strong>{!feeStudents.length ? 'No active enrolled students are available.' : 'No fee structures are available yet.'}</strong><span>{!feeStudents.length ? 'Create the academic year and class/section, then enroll students from Academic Setup.' : 'Create and save a class fee plan in Fee structure first.'} After setup, use Refresh data.</span></div>}<VariantHeader kicker="STUDENT DUES" title="Assign fees and track instalments" description="Assign one saved fee plan to every active student in a class across all sections. Future enrollments are assigned automatically." chip={`${visibleAccounts.length} accounts`} /><form className="fee-inline-form" onSubmit={assignFeeAccount}><label>Academic year<select required value={feeAssignYear} onChange={(event) => { setFeeAssignYear(event.target.value); setFeeAssignClass(''); setFeeAssignStructure('') }}><option value="">Select academic year</option>{feeOptions.academicYears.map((year) => <option key={year._id} value={year._id}>{year.name}{year.isActive ? ' · Active' : ''}</option>)}</select></label><label>Class / standard<select required value={feeAssignClass} onChange={(event) => { setFeeAssignClass(event.target.value); setFeeAssignStructure('') }}><option value="">Select class</option>{feeOptions.classes.filter((item) => String(item.academicYear?._id || item.academicYear) === String(feeAssignYear)).map((item) => <option key={item._id} value={item._id}>Class {item.name}</option>)}</select></label><label>Fee structure<select required value={feeAssignStructure} onChange={(event) => setFeeAssignStructure(event.target.value)}><option value="">Select fee structure</option>{feeStructures.filter((item) => item.active !== false && String(item.class?._id || item.class) === String(feeAssignClass) && String(item.academicYear?._id || item.academicYear) === String(feeAssignYear)).map((item) => <option key={item._id} value={item._id}>{item.name} · {money(item.totalAmount)}</option>)}</select></label><button className="fee-primary-button" disabled={feeBusy || !feeAssignYear || !feeAssignClass || !feeAssignStructure}>{feeBusy ? 'Assigning…' : 'Assign to all sections'}</button></form><p className="fee-inline-help">One assignment creates an individual fee account for every active student enrolled in this class across all sections. Existing accounts are skipped; future enrollments receive the active class/year fee plan automatically.</p><div className="fee-filter-row"><label><Search size={17} /><input value={feeSearch} onChange={(event) => setFeeSearch(event.target.value)} placeholder="Search student, class or fee plan" /></label><select value={feeStatusFilter} onChange={(event) => setFeeStatusFilter(event.target.value)}><option value="all">All instalment statuses</option><option value="pending">Pending</option><option value="partial">Partially paid</option><option value="overdue">Overdue</option><option value="paid">Paid</option></select></div>{accountTable(visibleAccounts)}{visibleAccounts.length > 0 && <div className="fee-account-details"><h3>Instalment ledger</h3>{visibleAccounts.map((account) => <article key={account._id}><div><strong>{account.student?.name || 'Student'} · {account.class?.name || '—'}-{account.section?.name || '—'}</strong><span>{account.feeStructure?.name || 'Fee account'} · Balance {money(account.balance)}</span></div><div className="fee-instalment-list">{account.instalments.map((item) => <div key={item._id}><span><strong>{item.name}</strong><small>Due {date(item.dueDate)} · {statusLabel(item.status)}</small></span><span>{money(item.paid)} paid <strong>{money(item.balance)} due</strong></span></div>)}</div></article>)}</div>}</section>}
      {activeTab === 'Payments' && financeRoles && <section className="module-variant-panel fee-ledger-panel">{!accounts.length && <div className="fee-feedback fee-setup-guidance"><strong>No assigned fee accounts are available.</strong><span>Create a class fee structure first. It is automatically assigned to active students enrolled in that class.</span></div>}<VariantHeader kicker="PAYMENT REGISTER" title="Record offline payment" description="Offline payments remain pending until an authorized finance user verifies them." chip={`${pendingPayments.length} awaiting verification`} /><form className="fee-inline-form fee-payment-form" onSubmit={recordOfflinePayment}><div className="fee-payment-student-lookup"><label htmlFor="fee-payment-student-search">Find student</label><div className="fee-payment-searchbox"><Search size={17} /><input id="fee-payment-student-search" autoComplete="off" value={feePaymentSearch} onChange={(event) => { setFeePaymentSearch(event.target.value); setSelectedFeePaymentAccount(null); setFeePaymentAccount(''); setFeePaymentInstalment(''); setFeePaymentAmount('') }} placeholder="Search name, admission number or email…" /></div>{feePaymentSearch.trim().length < 2 && !selectedFeePaymentAccount && <small>Type at least 2 characters. Search results are loaded from the server.</small>}{feePaymentSearchLoading && <small>Searching fee accounts…</small>}{feePaymentSearch.trim().length >= 2 && !feePaymentSearchLoading && !feePaymentResults.length && !selectedFeePaymentAccount && <small>No matching student fee accounts with an outstanding balance.</small>}{feePaymentResults.length > 0 && !selectedFeePaymentAccount && <div className="fee-payment-search-results" role="listbox" aria-label="Matching student fee accounts">{feePaymentResults.map((account) => <button type="button" key={account._id} role="option" aria-selected="false" onClick={() => { setSelectedFeePaymentAccount(account); setFeePaymentAccount(account._id); setFeePaymentInstalment(account.suggestedInstalmentId || ''); setFeePaymentSearch(account.student?.name || ''); setFeePaymentResults([]); setFeePaymentAmount('') }}><strong>{account.student?.name || 'Student'}</strong><span>{account.student?.admissionNumber ? `Admission ${account.student.admissionNumber} · ` : ''}{account.class?.name || 'Class'}{account.section?.name ? `-${account.section.name}` : ''} · {account.academicYear?.name || 'Academic year'}</span><b>Balance {money(account.balance)}</b></button>)}</div>}</div>{selectedFeePaymentAccount && <div className="fee-payment-selected"><div className="fee-payment-selected-head"><div><small>SELECTED STUDENT</small><strong>{selectedFeePaymentAccount.student?.name}</strong><span>{selectedFeePaymentAccount.class?.name || 'Class'}{selectedFeePaymentAccount.section?.name ? ` · Section ${selectedFeePaymentAccount.section.name}` : ''} · {selectedFeePaymentAccount.academicYear?.name || 'Academic year'}</span></div><button type="button" className="fee-outline-button" onClick={() => { setSelectedFeePaymentAccount(null); setFeePaymentAccount(''); setFeePaymentInstalment(''); setFeePaymentSearch(''); setFeePaymentAmount('') }}>Change</button></div><div className="fee-payment-balance-grid"><div><small>Total fee</small><strong>{money(selectedFeePaymentAccount.totalAmount)}</strong></div><div><small>Verified paid</small><strong>{money(selectedFeePaymentAccount.paidAmount)}</strong></div><div><small>Outstanding</small><strong>{money(selectedFeePaymentAccount.balance)}</strong></div></div></div>}<label>Instalment<select required disabled={!selectedFeePaymentAccount} value={feePaymentInstalment} onChange={(event) => { setFeePaymentInstalment(event.target.value); setFeePaymentAmount('') }}><option value="">Select instalment</option>{(activeAccount?.instalments || []).filter((item) => item.availableToCollect > 0 || item.balance > 0).map((item) => <option key={item._id} value={item._id}>{item.name} · remaining {money(item.availableToCollect ?? item.balance)}{item.reserved > 0 ? ` · ${money(item.reserved)} pending` : ''}</option>)}</select></label><label>Amount received<input required disabled={!selectedFeePaymentAccount || !feePaymentInstalment} type="number" min="0.01" max={activeAccount?.instalments?.find((item) => String(item._id) === String(feePaymentInstalment))?.availableToCollect ?? activeAccount?.instalments?.find((item) => String(item._id) === String(feePaymentInstalment))?.balance ?? undefined} step="0.01" value={feePaymentAmount} onChange={(event) => setFeePaymentAmount(event.target.value)} placeholder="Amount ₹" /></label><label>Method<select value={feePaymentMethod} onChange={(event) => setFeePaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank_transfer">Bank transfer</option><option value="cheque">Cheque</option></select></label><label>Reference / transaction ID<input value={feePaymentReference} onChange={(event) => setFeePaymentReference(event.target.value)} placeholder="Optional reference" /></label><button className="fee-primary-button" disabled={feeBusy || !selectedFeePaymentAccount || !feePaymentInstalment}>{feeBusy ? 'Recording…' : 'Record payment'}</button></form><h3 className="fee-subheading">Transactions</h3>{paymentTable(visiblePayments)}</section>}
      {(activeTab === 'My fee account' || activeTab === 'Overview') && !financeRoles && <section className="module-variant-panel fee-ledger-panel"><VariantHeader kicker="MY FEE ACCOUNT" title="Your assigned fee instalments" description="Pay online through the school's configured payment gateway or review recorded payments." chip={`${accounts.length} fee accounts`} />{accounts.length ? accounts.map((account) => <article className="fee-family-account" key={account._id}><div className="fee-family-account-head"><div><h3>{account.feeStructure?.name || 'Fee account'}</h3><p>{account.class?.name || 'Class'} · {account.section?.name || 'Section'}</p></div><div><small>Remaining balance</small><strong>{money(account.balance)}</strong></div></div><div className="fee-instalment-list">{account.instalments.map((item) => <div key={item._id}><span><strong>{item.name}</strong><small>Due {date(item.dueDate)} · {statusLabel(item.status)}</small></span><span>{money(item.paid)} paid <strong>{money(item.balance)} due</strong>{item.balance > 0 && <button type="button" className="fee-outline-button" onClick={() => payOnline(account, item)}>Pay online</button>}</span></div>)}</div></article>) : empty('Your fee account is not available yet', 'The school has not assigned fees to your linked student account. Contact the school finance office if you think this is incorrect.')}</section>}
      {(activeTab === 'Payment history' || activeTab === 'Receipts' || activeTab === 'Payments' && !financeRoles) && <section className="module-variant-panel fee-ledger-panel"><VariantHeader kicker={activeTab === 'Receipts' ? 'RECEIPT REGISTER' : 'PAYMENT HISTORY'} title={activeTab === 'Receipts' ? 'Confirmed receipts' : 'Payments linked to your account'} description="Only confirmed transactions have receipts and affect your balance." />{paymentTable(activeTab === 'Receipts' ? visiblePayments.filter((item) => item.status === 'verified') : visiblePayments)}</section>}
      {activeTab === 'Reports' && financeRoles && <section className="module-variant-panel fee-ledger-panel"><VariantHeader kicker="FINANCE REPORTS" title="Collection and dues report" description="Export the current live account register as CSV for reconciliation." /><div className="fee-report-summary"><div><span>Fees assigned</span><strong>{money(summary.feesAssigned)}</strong></div><div><span>Collected</span><strong>{money(summary.collected)}</strong></div><div><span>Outstanding</span><strong>{money(summary.outstanding)}</strong></div><div><span>Overdue accounts</span><strong>{summary.overdueAccounts ?? '—'}</strong></div></div><button type="button" className="fee-primary-button" onClick={() => { const lines = [['Student','Class','Fee structure','Assigned','Paid','Balance','Instalment','Due date','Status']]; visibleAccounts.forEach((account) => account.instalments.forEach((item) => lines.push([account.student?.name || '', account.class?.name || '', account.feeStructure?.name || '', item.amount, item.paid, item.balance, item.name, date(item.dueDate), item.status]))); const csv = lines.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"','""')}"`).join(',')).join('\r\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })); const link = document.createElement('a'); link.href = url; link.download = 'school-fee-report.csv'; link.click(); URL.revokeObjectURL(url) }}>Export CSV report</button></section>}
      {feeLoading && <p className="fee-loading-note">Loading the latest finance records…</p>}
      {!feeLoading && !feeError && !feeData.available && empty('Finance data unavailable', 'No live finance data was returned. Check the server and database connection; no sample values are being displayed.')}
    </div>
  }

  const renderFinance = () => (
    <section className="module-variant-panel"><VariantHeader kicker="FINANCE REGISTER" title={`${module.title} overview`} description={module.description} chip={`${filteredRows.length} records`} /><DataTable columns={module.columns} rows={filteredRows} className="finance-table" /></section>
  )

  const renderReports = () => (
    <div className="analytics-grid">{module.stats.slice(0, 3).map(([label, value, trend]) => <article className="analytics-card" key={label}><span className="variant-kicker">METRIC</span><h3>{label}</h3><strong>{value}</strong><small>{trend || 'Current period'}</small></article>)}
      <article className="analytics-card wide"><span className="variant-kicker">REPORT CENTER</span><h3>Available reports</h3><div className="report-list">{filteredRows.map((row, index) => <div className="report-row" key={`${row[0]}-${index}`}><strong>{row[0]}</strong><span>{row[1]} · {row[2]}</span><button type="button">Open</button></div>)}</div></article>
    </div>
  )

  const renderAssessment = () => (
    <div className="assessment-board"><section className="assessment-column"><span className="variant-kicker">WORKFLOW</span><h3>{module.title}</h3><div className="assessment-list">{filteredRows.slice(0, 4).map((row, index) => <article className="assessment-item" key={`${row[0]}-${index}`}><strong>{row[0]}</strong><span>{row.slice(1, -1).join(' · ')}</span><span className="variant-chip">{row[row.length - 1]}</span></article>)}</div></section>
      <section className="assessment-column"><span className="variant-kicker">QUICK ACTIONS</span><h3>Next steps</h3><div className="assessment-list">{actions.map((action, index) => <article className="assessment-item" key={action}><strong>{action}</strong><span>{index === 0 ? 'Start the next workflow from here.' : 'Open this section to continue managing school work.'}</span><span className="variant-chip">Ready</span></article>)}</div></section>
    </div>
  )

  const renderChildren = () => (
    <section className="module-variant-panel"><VariantHeader kicker="FAMILY PORTAL" title="Children at a glance" description="Each child gets a focused snapshot instead of a generic school table." chip="2 children" /><div className="child-board">{filteredRows.map((row) => <article className="child-card" key={row[0]}><div className="child-card-head"><div className="child-avatar">{row[0].split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><div><h3>{row[0]}</h3><p>{row[1]} · {row[4]}</p></div></div><div className="child-metrics"><div><span>Attendance</span><strong>{row[2]}</strong></div><div><span>Average</span><strong>{row[3]}</strong></div><div><span>Fee</span><strong>{row[4]}</strong></div></div></article>)}</div></section>
  )

  const renderProfile = () => (
    <div className="student-profile-workspace">
      <section className="module-variant-panel student-profile-intro">
        <VariantHeader kicker="YOUR ACCOUNT" title="Personal information" description="Update the name and email connected to your school login. Changes are saved to your account." chip={profileLoading ? 'Loading profile' : user?.roleLabel || user?.role || 'Account'} />
        <div className="student-profile-identity"><div className="student-profile-avatar-large">{(profileForm.name || user?.name || 'S').trim().charAt(0).toUpperCase()}</div><div><strong>{profileForm.name || user?.name || 'Student account'}</strong><span>{profileForm.email || user?.email || 'No email available'}</span><small>{profileSchool?.name || 'School account'} · {user?.roleLabel || user?.role || 'Member'}</small></div><span className="student-profile-secure">Account verified by login</span></div>
      </section>
      <section className="module-variant-panel student-profile-edit-panel">
        <VariantHeader kicker="EDIT DETAILS" title="Account settings" description="Your changes are validated by the server before they are saved." />
        {profileError && <div className="student-profile-message error" role="alert">{profileError}</div>}
        {profileSuccess && <div className="student-profile-message success" role="status">{profileSuccess}</div>}
        <form className="student-profile-form" onSubmit={saveProfile}>
          <div className="student-profile-form-section"><div><h3>Basic information</h3><p>Use an email address you can access.</p></div><div className="student-profile-form-grid">
            <label>Full name<input autoComplete="name" value={profileForm.name} onChange={(event) => setProfileForm((current) => ({ ...current, name: event.target.value }))} required maxLength={100} /></label>
            <label>Email address{user?.role === 'parent' && <span className="profile-field-hint">Optional · add your own email if you want to use it for contact or login.</span>}<input type="email" autoComplete="email" value={profileForm.email} onChange={(event) => setProfileForm((current) => ({ ...current, email: event.target.value }))} required={user?.role !== 'parent'} maxLength={254} placeholder={user?.role === 'parent' ? 'Enter your email (optional)' : 'Enter email address'} /></label>
          </div></div>
          <div className="student-profile-form-section"><div><h3>Change password</h3><p>Leave both password fields blank if you do not want to change it. A minimum of 6 characters is required.</p></div><div className="student-profile-form-grid">
            <label>Current password<input type="password" autoComplete="current-password" value={profileForm.currentPassword} onChange={(event) => setProfileForm((current) => ({ ...current, currentPassword: event.target.value }))} placeholder="Required only for password change" /></label>
            <label>New password<input type="password" autoComplete="new-password" value={profileForm.newPassword} onChange={(event) => setProfileForm((current) => ({ ...current, newPassword: event.target.value }))} minLength={6} placeholder="At least 6 characters" /></label>
          </div></div>
          <div className="student-profile-form-footer"><span><strong>Private account data</strong><small>Passwords are hashed by the server and are never displayed.</small></span><button type="submit" className="student-profile-save" disabled={profileSaving || profileLoading}>{profileSaving ? 'Saving changes…' : 'Save changes'}</button></div>
        </form>
      </section>
      <section className="module-variant-panel student-profile-security"><div><span className="student-profile-security-icon">✓</span><div><strong>Account security</strong><p>Your account is authenticated using your existing school login. Password updates require your current password.</p></div></div><span className="student-profile-role">{user?.roleLabel || user?.role || 'Member'}</span></section>
    </div>
  )

  const renderCommunication = () => (
    <section className="module-variant-panel"><VariantHeader kicker="SCHOOL LIFE" title={module.title} description={module.description} chip="Live register" /><div className="communication-list">{filteredRows.map((row, index) => <article className="communication-item" key={`${row[0]}-${index}`}><div className="communication-icon"><FileText size={17} /></div><div><strong>{row[0]}</strong><span>{row.slice(1, -1).join(' · ')}</span></div><span className={`status-pill ${statusClass(row[row.length - 1])}`}>{row[row.length - 1]}</span></article>)}</div></section>
  )

  const renderDefault = () => <section className="module-variant-panel"><VariantHeader kicker="LIVE REGISTER" title={`${module.title} overview`} description={`${filteredRows.length} records shown`} /><DataTable columns={module.columns} rows={filteredRows} /></section>

  const renderBody = () => {
    if (user?.role === 'teacher') {
      if (teacherLoading) return <section className="module-variant-panel teacher-record-state"><strong>Loading your assigned records…</strong><span>Only records connected to your teacher account are shown.</span></section>
      if (teacherLoadError) return <section className="module-variant-panel teacher-record-state"><strong>Records could not be loaded</strong><span>{teacherLoadError}</span><button type="button" className="secondary-button" onClick={() => setQuery((value) => value)}>Retry after refreshing this page</button></section>
      if (moduleKey === 'my-classes') {
        return (
          <section className="teacher-classes-workspace">
            <div className="teacher-classes-heading">
              <div><span className="teacher-classes-eyebrow">YOUR TEACHING LOAD</span><h2>Classes you teach</h2><p>Only classes and sections assigned to your account are shown here.</p></div>
              <span className="teacher-classes-count">{filteredRows.length} {filteredRows.length === 1 ? 'class' : 'classes'}</span>
            </div>
            {filteredRows.length ? (
              <div className="teacher-classes-grid">
                {filteredRows.map((row, index) => {
                  const subjects = String(row[2] || '').split(',').map((subject) => subject.trim()).filter(Boolean)
                  return (
                    <article className="teacher-class-card" key={`${row[0]}-${row[1]}-${index}`}>
                      <div className="teacher-class-card-top">
                        <span className="teacher-class-symbol"><BookOpen size={21} /></span>
                        <span className="teacher-class-status">{row[3] || 'Assigned'}</span>
                      </div>
                      <div className="teacher-class-name"><span>CLASS</span><h3>{row[0]}</h3><p>Section {row[1]}</p></div>
                      <div className="teacher-class-subjects">
                        <span>ASSIGNED SUBJECTS</span>
                        <div>{subjects.length ? subjects.map((subject) => <span className="teacher-subject-chip" key={subject}>{subject}</span>) : <span className="teacher-class-empty">No subject listed</span>}</div>
                      </div>
                      <div className="teacher-class-card-footer"><span><Users size={15} /> Your assigned section</span><ChevronRight size={18} /></div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="teacher-classes-empty"><BookOpen size={26} /><strong>No classes assigned yet</strong><p>Your principal can assign classes, sections and subjects to your account.</p></div>
            )}
          </section>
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
