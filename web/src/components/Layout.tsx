import { useEffect, useState, type FormEvent } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { topics } from '../lib/topics'
import { Loading } from './ui'

const menuItem = 'block px-4 py-2 text-sm hover:text-indigo-700'
const navItem = ({ isActive }: { isActive: boolean }) =>
  `px-2 py-2 text-sm whitespace-nowrap hover:text-indigo-700 ${isActive ? 'font-bold text-indigo-700' : ''}`

function SearchBox() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const query = params.get('q') ?? ''
  const search = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const q = String(new FormData(e.currentTarget).get('q')).trim()
    navigate(`/search?q=${encodeURIComponent(q)}`)
  }
  return (
    <form role="search" onSubmit={search}
      className="order-last flex w-full items-center rounded-full border border-ink bg-slate-50 focus-within:outline-2 focus-within:outline-indigo-600 md:order-none md:w-64 md:flex-none">
      <button className="py-2.5 pr-2 pl-4" aria-label="Search">
        <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-slate-500 stroke-2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
        </svg>
      </button>
      <input key={query} name="q" type="search" defaultValue={query} aria-label="Search for a course"
        placeholder="Search for a course" className="w-full min-w-0 rounded-full bg-transparent py-2.5 pr-4 text-sm outline-none" />
    </form>
  )
}

export function Layout() {
  const { user, has, logout } = useAuth()
  const { pathname, search } = useLocation()
  const [open, setOpen] = useState<'' | 'explore' | 'account' | 'mobile'>('')
  const toggle = (menu: typeof open) => () => setOpen(open === menu ? '' : menu)

  useEffect(() => setOpen(''), [pathname, search])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen('') }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])

  const links: [string, string][] = []
  // Administrators manage training; they have no learner pages.
  if (user && !has('Administrator')) links.push(['/dashboard', 'My learning'], ['/assignments', 'My assignments'], ['/submissions', 'My results'])
  if (has('Evaluator', 'Administrator')) links.push(['/evaluate', 'Evaluate'])
  if (has('Administrator')) links.push(['/admin', 'Admin'])
  const info: [string, string][] = [['/about', 'About us'], ['/contact', 'Contact us']]
  const initials = user?.fullName.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-2">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
        {open && <div className="fixed inset-0" onClick={() => setOpen('')} />}
        <nav className="relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <Link to="/" className="flex items-center gap-3 whitespace-nowrap">
            <img src="/logo.webp" alt="" width={1000} height={950} className="h-auto w-[70px] shrink-0 object-contain md:w-[125px]" />
            <span className="text-xl font-black tracking-tight">MCC<span className="text-indigo-600"> Training</span></span>
          </Link>
          <div className="relative hidden lg:block">
            <button className="px-2 py-2 text-sm hover:text-indigo-700" aria-expanded={open === 'explore'} onClick={toggle('explore')}>
              Explore
            </button>
            {open === 'explore' && (
              <ul className="absolute left-0 mt-3 w-56 border border-slate-200 bg-white py-2 shadow-lg">
                {topics.map(t => <li key={t.slug}><Link className={menuItem} to={`/training/${t.slug}/video`}>{t.name}</Link></li>)}
              </ul>
            )}
          </div>
          <SearchBox />
          <div className="hidden items-center gap-2 lg:ml-auto lg:flex">
            {info.map(([to, text]) => <NavLink key={to} to={to} className={navItem}>{text}</NavLink>)}
            {links.map(([to, text]) => <NavLink key={to} to={to} className={navItem}>{text}</NavLink>)}
            {!user && <>
              <Link className="btn-light" to="/login">Log in</Link>
              <Link className="btn !min-h-10" to="/register">Sign up</Link>
            </>}
            {user && (
              <div className="relative">
                <button className="grid size-9 place-items-center rounded-full bg-ink text-sm font-bold text-white"
                  aria-label={`Account menu for ${user.fullName}`} aria-expanded={open === 'account'} onClick={toggle('account')}>
                  {initials}
                </button>
                {open === 'account' && (
                  <div className="absolute right-0 mt-3 w-64 border border-slate-200 bg-white py-2 shadow-lg">
                    <p className="border-b border-slate-200 px-4 pb-2 font-bold break-words">{user.fullName}
                      <span className="block text-xs font-normal text-slate-500">{user.email}</span></p>
                    <button className={`${menuItem} w-full text-left`} onClick={() => { setOpen(''); void logout() }}>Log out</button>
                  </div>
                )}
              </div>
            )}
          </div>
          <button className="btn-light ml-auto lg:hidden" aria-expanded={open === 'mobile'} onClick={toggle('mobile')}>Menu</button>
          {open === 'mobile' && (
            <div className="absolute inset-x-0 top-full max-h-[75vh] overflow-y-auto border-y border-slate-200 bg-white py-2 shadow-lg lg:hidden">
              {[...links, ...info].map(([to, text]) => <Link key={to} className={menuItem} to={to}>{text}</Link>)}
              {user
                ? <button className={`${menuItem} w-full text-left`} onClick={() => { setOpen(''); void logout() }}>Log out ({user.fullName})</button>
                : <><Link className={menuItem} to="/login">Log in</Link><Link className={menuItem} to="/register">Sign up</Link></>}
              <p className="mt-2 border-t border-slate-200 px-4 pt-3 text-xs font-bold text-slate-500 uppercase">Explore</p>
              {topics.map(t => <Link key={t.slug} className={menuItem} to={`/training/${t.slug}/video`}>{t.name}</Link>)}
            </div>
          )}
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:py-8"><Outlet /></main>
      <footer className="bg-ink px-4 py-8 text-sm text-white">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {[['/', 'Home'], ...info].map(([to, text]) => <li key={to}><Link className="hover:underline" to={to}>{text}</Link></li>)}
        </ul>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
          <span className="text-lg font-black">MCC Training</span>
          <span className="text-slate-300">© {new Date().getFullYear()} MCC · Internal use only</span>
        </div>
      </footer>
    </div>
  )
}

export function Protected({ roles, notFor }: { roles?: string[]; notFor?: string }) {
  const { user, ready, has } = useAuth()
  const location = useLocation()
  if (!ready) return <Loading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (notFor && has(notFor)) return <Navigate to="/admin" replace />
  if (roles && !has(...roles)) return <Navigate to="/dashboard" replace />
  return <Outlet />
}
