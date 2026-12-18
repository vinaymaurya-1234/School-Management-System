import { useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Menu, Search, Bell, ChevronDown, GraduationCap, Home, MessageCircle,
  Users, UserRound, BookOpen, CalendarDays, ClipboardCheck, Wallet,
  FileText, ChartNoAxesColumn, Settings, LogOut, X, School, BriefcaseBusiness,
  NotebookTabs, Megaphone, Clock3, Trophy, UserCog, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import '../styles/PremiumShell.css'
import '../styles/PremiumPolish.css'
import '../styles/StudentSchoolLife.css'
import '../styles/ResponsiveYouTubeShell.css'
import '../styles/YouTubeAppShell.css'
import '../styles/SchoolOSVisualRefresh.css'

const roleNavigation = {
  principal: [
    { title: 'Overview', items: [
      ['Home', '/dashboard/principal', Home],
      ['Messages', '/module/messages', MessageCircle],
    ]},
    { title: 'School management', items: [
      ['Students', '/module/students', Users],
      ['Teachers', '/module/teachers', UserRound],
      ['Classes', '/module/classes', School],
      ['Subjects', '/module/subjects', BookOpen],
      ['Teacher assignments', '/module/teacher-assignments', UserCog],
      ['Timetable', '/module/timetable', CalendarDays],
    ]},
    { title: 'Daily operations', items: [
      ['Attendance', '/module/attendance', ClipboardCheck],
      ['Fees & payments', '/module/fees', Wallet],
      ['Exams', '/module/exams', NotebookTabs],
      ['Results', '/module/results', Trophy],
      ['Reports', '/module/reports', ChartNoAxesColumn],
      ['Notices', '/module/notices', Megaphone],
      ['Events', '/module/events', CalendarDays],
      ['Payroll', '/module/payroll', BriefcaseBusiness],
      ['Leave', '/module/leave', Clock3],
    ]},
    { title: 'More', items: [
      ['Admissions', '/module/admissions', FileText],
      ['Staff & HR', '/module/staff', BriefcaseBusiness],
      ['Login credentials', '/module/login-credentials', Settings],
      ['Teacher credentials', '/module/teacher-credentials', Settings],
      ['Profile', '/module/profile', UserRound],
    ]},
  ],
  teacher: [
    { title: 'Overview', items: [
      ['Home', '/dashboard/teacher', Home],
      ['Messages', '/module/messages', MessageCircle],
    ]},
    { title: 'Teaching', items: [
      ['My classes', '/module/my-classes', School],
      ['My students', '/module/my-students', Users],
      ['Class attendance', '/module/class-attendance', ClipboardCheck],
      ['Timetable', '/module/timetable', CalendarDays],
      ['Assignments', '/module/assignments', NotebookTabs],
      ['Exam schedule', '/module/exam-schedule', FileText],
      ['Enter marks', '/module/enter-marks', Trophy],
      ['Marks review', '/module/marks-review', ClipboardCheck],
      ['Student performance', '/module/student-performance', ChartNoAxesColumn],
    ]},
    { title: 'School', items: [
      ['Notices', '/module/notices', Megaphone],
      ['Events', '/module/events', CalendarDays],
      ['Parent communication', '/module/parent-communication', MessageCircle],
      ['My leave', '/module/leave', Clock3],
      ['My profile', '/module/profile', UserRound],
    ]},
  ],
  student: [
    { title: 'Overview', items: [
      ['Home', '/dashboard/student', Home],
      ['Messages', '/module/messages', MessageCircle],
    ]},
    { title: 'Learning', items: [
      ['Attendance', '/module/attendance', ClipboardCheck],
      ['Timetable', '/module/timetable', CalendarDays],
      ['Exams', '/module/exams', NotebookTabs],
      ['Results', '/module/results', Trophy],
      ['Assignments', '/module/assignments', FileText],
    ]},
    { title: 'School life', items: [
      ['Notices', '/module/notices', Megaphone],
      ['Events & holidays', '/module/events', CalendarDays],
      ['Fees & receipts', '/module/fees', Wallet],
      ['My profile', '/module/profile', UserRound],
    ]},
  ],
  parent: [
    { title: 'Overview', items: [
      ['Home', '/dashboard/parent', Home],
      ['My children', '/module/children', Users],
      ['Messages', '/module/messages', MessageCircle],
    ]},
    { title: 'Child progress', items: [
      ['Attendance', '/module/attendance', ClipboardCheck],
      ['Timetable', '/module/timetable', CalendarDays],
      ['Exams', '/module/exams', NotebookTabs],
      ['Results', '/module/results', Trophy],
      ['Assignments', '/module/assignments', FileText],
    ]},
    { title: 'School', items: [
      ['Notices', '/module/notices', Megaphone],
      ['Events & holidays', '/module/events', CalendarDays],
      ['Fees & receipts', '/module/fees', Wallet],
      ['My profile', '/module/profile', UserRound],
    ]},
  ],
  accountant: [
    { title: 'Overview', items: [
      ['Home', '/dashboard/accountant', Home],
      ['Messages', '/module/messages', MessageCircle],
    ]},
    { title: 'Finance', items: [
      ['Fees & payments', '/module/fees', Wallet],
      ['Payroll', '/module/payroll', BriefcaseBusiness],
      ['Financial reports', '/module/reports', ChartNoAxesColumn],
      ['Student directory', '/module/students', Users],
      ['My profile', '/module/profile', UserRound],
    ]},
  ],
}

const homeByRole = {
  principal: '/dashboard/principal',
  teacher: '/dashboard/teacher',
  student: '/dashboard/student',
  parent: '/dashboard/parent',
  accountant: '/dashboard/accountant',
}

function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef(null)
  const role = user?.role || 'principal'
  const sections = roleNavigation[role] || roleNavigation.principal
  const allItems = useMemo(() => sections.flatMap(section => section.items), [sections])
  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    return allItems.filter(([label, href]) => label.toLowerCase().includes(q) || href.toLowerCase().includes(q)).slice(0, 7)
  }, [allItems, search])

  useEffect(() => {
    setMobileDrawerOpen(false)
    setSearchOpen(false)
    setProfileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const closeSearch = (event) => {
      if (!searchRef.current?.contains(event.target)) setSearchOpen(false)
    }
    document.addEventListener('pointerdown', closeSearch)
    return () => document.removeEventListener('pointerdown', closeSearch)
  }, [])

  const goTo = (href) => {
    navigate(href)
    setSearch('')
    setSearchOpen(false)
    setMobileDrawerOpen(false)
    setProfileOpen(false)
  }
  const signOut = () => {
    logout()
    navigate('/login', { replace: true })
  }
  const mobileItems = sections.flatMap(section => section.items).filter(([label]) =>
    ['Home', 'Messages', 'Attendance', 'My classes', 'Timetable', 'My children', 'Fees & payments', 'Fees & receipts'].includes(label)
  ).slice(0, 4)
  const mobileNav = [...mobileItems]
  if (!mobileNav.some(([label]) => label === 'Home')) mobileNav.unshift(['Home', homeByRole[role], Home])
  mobileNav.push(['More', '#more', Menu])

  return (
    <div className={`youtube-school-app ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${mobileDrawerOpen ? 'mobile-drawer-open' : ''}`}>
      <header className="yt-app-header">
        <div className="yt-header-start">
          <button className="yt-icon-button yt-menu-toggle" type="button" aria-label="Toggle navigation" onClick={() => {
            if (window.matchMedia('(max-width: 900px)').matches) setMobileDrawerOpen(value => !value)
            else setSidebarCollapsed(value => !value)
          }}>
            <Menu size={22} />
          </button>
          <button className="yt-brand" type="button" onClick={() => goTo(homeByRole[role] || '/dashboard/principal')} aria-label="SchoolOS home">
            <span className="yt-brand-mark"><GraduationCap size={23} /></span>
            <span className="yt-brand-name">SchoolOS</span>
          </button>
        </div>

        <div className="yt-search-wrap" ref={searchRef}>
          <div className="yt-search-box">
            <Search size={19} />
            <input
              type="search"
              aria-label="Search school"
              placeholder="Search students, classes, pages..."
              value={search}
              onFocus={() => setSearchOpen(true)}
              onChange={event => { setSearch(event.target.value); setSearchOpen(true) }}
              onKeyDown={event => {
                if (event.key === 'Enter' && searchResults[0]) goTo(searchResults[0][1])
                if (event.key === 'Escape') setSearchOpen(false)
              }}
            />
            {search && <button type="button" aria-label="Clear search" onClick={() => { setSearch(''); setSearchOpen(false) }}><X size={17} /></button>}
          </div>
          {searchOpen && search.trim() && (
            <div className="yt-search-results">
              {searchResults.length ? searchResults.map(([label, href, Icon]) => (
                <button type="button" key={href} onClick={() => goTo(href)}>{Icon && <Icon size={17} />}<span>{label}</span></button>
              )) : <p>No matching school pages found.</p>}
            </div>
          )}
        </div>

        <div className="yt-header-actions">
          <button className="yt-icon-button" type="button" aria-label="Open notices" onClick={() => goTo('/module/notices')}><Bell size={20} /></button>
          <div className="yt-profile-wrap">
            <button className="yt-profile-button" type="button" aria-expanded={profileOpen} onClick={() => setProfileOpen(value => !value)}>
              <span className="yt-user-avatar">{String(user?.name || 'U').trim().charAt(0).toUpperCase()}</span>
              <span className="yt-profile-name">{user?.name || 'Account'}</span>
              <ChevronDown size={15} />
            </button>
            {profileOpen && <div className="yt-profile-menu">
              <div className="yt-profile-summary"><span className="yt-user-avatar">{String(user?.name || 'U').trim().charAt(0).toUpperCase()}</span><span><strong>{user?.name || 'Account'}</strong><small>{user?.email || user?.roleLabel || role}</small></span></div>
              <button type="button" onClick={() => goTo('/module/profile')}><UserRound size={17} /> Your profile</button>
              <button type="button" onClick={signOut}><LogOut size={17} /> Sign out</button>
            </div>}
          </div>
        </div>
      </header>

      {mobileDrawerOpen && <button className="yt-drawer-backdrop" type="button" aria-label="Close navigation" onClick={() => setMobileDrawerOpen(false)} />}

      <aside className={`yt-sidebar ${mobileDrawerOpen ? 'is-mobile-open' : ''}`} aria-label="Main navigation">
        <div className="yt-sidebar-scroll">
          {sections.map(section => (
            <div className="yt-sidebar-section" key={section.title}>
              {!sidebarCollapsed && <div className="yt-sidebar-heading">{section.title}</div>}
              {section.items.map(([label, href, Icon]) => (
                <NavLink key={href} to={href} end={href.startsWith('/dashboard/')} title={sidebarCollapsed ? label : undefined} className={({ isActive }) => `yt-sidebar-link ${isActive ? 'active' : ''}`}>
                  <Icon size={21} strokeWidth={1.9} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </div>
        {!sidebarCollapsed && <div className="yt-sidebar-footer">SchoolOS · School management</div>}
      </aside>

      <main className="yt-main-content">
        <div className="premium-page-content">
          <Outlet />
        </div>
      </main>

      <nav className="yt-mobile-bottom-nav" aria-label="Quick navigation">
        {mobileNav.map(([label, href, Icon]) => href === '#more' ? (
          <button key={label} type="button" className="yt-mobile-nav-item" onClick={() => setMobileDrawerOpen(true)}><Icon size={21} /><span>{label}</span></button>
        ) : (
          <NavLink key={href} to={href} className={({ isActive }) => `yt-mobile-nav-item ${isActive ? 'active' : ''}`}><Icon size={21} /><span>{label}</span></NavLink>
        ))}
      </nav>
    </div>
  )
}

export default DashboardLayout
