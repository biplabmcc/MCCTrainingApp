import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, download } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Notice } from '../lib/types'
import { AdminAllocations } from './AdminAllocations'
import { AdminEvents } from './AdminEvents'
import { Alert, Badge, Field, Loading, formValues, formatDate, useAction, useApi } from '../components/ui'

export interface UserRow { userId: number; fullName: string; email: string; isActive: boolean; roles: string[] }
export interface Course {
  courseId: number; title: string; description: string | null; status: string
  minSessionsRequired: number; completionThresholdPercent: number
}

const tabs = { courses: 'Courses', allocations: 'Allocate assignments', users: 'Users', reports: 'Reports', notices: 'Notices', events: 'Events', messages: 'Messages' }

export function Admin() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') ?? 'courses') as keyof typeof tabs
  return (
    <div className="space-y-4">
      <h1>Administration</h1>
      <div className="flex flex-wrap gap-2">
        {Object.entries(tabs).map(([key, text]) => (
          <button key={key} className={tab === key ? 'btn' : 'btn-light'} onClick={() => setParams({ tab: key })}>{text}</button>
        ))}
      </div>
      {tab === 'courses' && <Courses />}
      {tab === 'allocations' && <AdminAllocations />}
      {tab === 'users' && <Users />}
      {tab === 'reports' && <Reports />}
      {tab === 'notices' && <Notices />}
      {tab === 'events' && <AdminEvents />}
      {tab === 'messages' && <Messages />}
    </div>
  )
}

function Courses() {
  const { data, error, reload } = useApi<Course[]>('/admin/courses')
  const action = useAction()
  if (!data) return <Loading error={error} />
  return (
    <div className="space-y-4">
      <form className="card flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={action.submit(async form => {
        await api('/admin/courses', { method: 'POST', body: formValues(form) })
        form.reset(); reload()
      })}>
        <div className="flex-1"><Field label="New course title" name="title" required maxLength={200} /></div>
        <div className="flex-1"><Field label="Description" name="description" maxLength={2000} /></div>
        <button className="btn" disabled={action.busy}>Add course</button>
      </form>
      <Alert error={action.error} />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Title</th><th>Status</th><th /></tr></thead>
          <tbody>{data.map(c => (
            <tr key={c.courseId}><td>{c.title}</td><td><Badge value={c.status} /></td>
              <td><Link className="link" to={`/admin/courses/${c.courseId}`}>Manage</Link></td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}

const roleNames = ['Learner', 'Evaluator', 'Administrator']

// Header only, so no sample row can be imported by mistake. It must match the header the import accepts.
function downloadImportTemplate() {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['FullName,Email\r\n'], { type: 'text/csv' }))
  link.download = 'user-import-template.csv'
  link.click()
  URL.revokeObjectURL(link.href)
}

function Users() {
  const { user: me } = useAuth()
  const { data, error, reload } = useApi<UserRow[]>('/admin/users')
  const action = useAction()
  const [search, setSearch] = useState('')
  if (!data) return <Loading error={error} />

  const update = (u: UserRow, change: Partial<UserRow>) => action.run(async () => {
    const { fullName, isActive, roles } = { ...u, ...change }
    await api(`/admin/users/${u.userId}`, { method: 'PUT', body: { fullName, isActive, roles } })
    reload()
  })
  // Administrator cannot be combined with another role; the server rejects it.
  const toggleRole = (roles: string[], role: string, on: boolean) =>
    !on ? roles.filter(x => x !== role)
      : role === 'Administrator' ? [role] : [...roles.filter(x => x !== 'Administrator'), role]
  const shown = data.filter(u => `${u.fullName} ${u.email}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => Number(a.isActive) - Number(b.isActive)) // accounts awaiting approval first

  return (
    <div className="space-y-4">
      <form className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end" onSubmit={action.submit(async form => {
        const { role, password, ...rest } = formValues(form)
        await api('/admin/users', { method: 'POST', body: { ...rest, password: password || null, roles: [role] } })
        form.reset(); reload()
      }, 'User added.')}>
        <Field label="Full name" name="fullName" required />
        <Field label="Email" name="email" type="email" required />
        <Field label="Password (optional)" name="password" type="password" minLength={10} autoComplete="new-password" />
        <label className="label">Role<select className="input" name="role">{roleNames.map(r => <option key={r}>{r}</option>)}</select></label>
        <button className="btn" disabled={action.busy}>Add user</button>
      </form>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="label flex-1">Bulk import (CSV with header FullName,Email)
          <input className="input" type="file" accept=".csv" onChange={e => {
            const input = e.currentTarget
            const file = input.files?.[0]
            if (!file) return
            const body = new FormData()
            body.append('file', file)
            void action.run(async () => {
              const result = await api<{ created: number; errors: string[] }>('/admin/users/import', { method: 'POST', body })
              input.value = ''; reload()
              if (result.errors.length) throw new Error(`Imported ${result.created}. ${result.errors.join(' ')}`)
            }, 'Import complete.')
          }} />
        </label>
        <button type="button" className="btn-light min-h-11" onClick={downloadImportTemplate}>Download Template</button>
      </div>
      <Alert error={action.error} done={action.done} />
      <input className="input" aria-label="Search users" placeholder="Search name or email" value={search}
        onChange={e => setSearch(e.target.value)} />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Roles</th><th>Status</th><th /></tr></thead>
          <tbody>{shown.map(u => (
            <tr key={u.userId}>
              <td>{u.fullName}</td><td>{u.email}</td>
              <td className="whitespace-nowrap">{roleNames.map(r => (
                <label key={r} className="mr-3 inline-flex items-center gap-1 text-xs">
                  <input type="checkbox" checked={u.roles.includes(r)} disabled={action.busy || u.userId === me?.userId}
                    onChange={e => void update(u, { roles: toggleRole(u.roles, r, e.target.checked) })} />{r}
                </label>
              ))}</td>
              <td><Badge value={u.isActive ? 'Active' : 'Pending / inactive'} /></td>
              <td>{u.userId !== me?.userId && (
                <button className="btn-light" disabled={action.busy} onClick={() => void update(u, { isActive: !u.isActive })}>
                  {u.isActive ? 'Deactivate' : 'Approve'}</button>
              )}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}

function Reports() {
  const [type, setType] = useState<'progress' | 'submissions' | 'attendance'>('progress')
  const [courseId, setCourseId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const courses = useApi<Course[]>('/admin/courses')
  const query = new URLSearchParams(Object.entries({ courseId, from, to }).filter(([, value]) => value)).toString()
  const dated = { progress: 'Enrolled', submissions: 'Submitted', attendance: 'Watched' }[type]
  const { data, error } = useApi<Record<string, unknown>[]>(`/admin/reports/${type}?${query}`)
  const action = useAction()
  const columns = data?.length ? Object.keys(data[0]).filter(k => !k.endsWith('Id')) : []
  const show = (key: string, value: unknown) =>
    value === null ? '—' : key.endsWith('At') ? formatDate(value as string) : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="label">Report<select className="input" value={type} onChange={e => setType(e.target.value as typeof type)}>
          <option value="progress">Progress</option><option value="submissions">Submissions and scores</option>
          <option value="attendance">Training attendance by user</option></select></label>
        <label className="label">Course<select className="input" value={courseId} onChange={e => setCourseId(e.target.value)}>
          <option value="">All courses</option>
          {courses.data?.map(c => <option key={c.courseId} value={c.courseId}>{c.title}</option>)}</select></label>
        <Field label={`${dated} from`} type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} />
        <Field label={`${dated} to`} type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} />
        <button className="btn" disabled={action.busy}
          onClick={() => void action.run(() => download(`/admin/reports/${type}?${query}&format=csv`, `${type}.csv`))}>Export CSV</button>
      </div>
      {type === 'attendance' && (
        <p className="text-sm text-slate-600">The dates filter on the day each course was last watched. Someone who watched
          in these dates and again later is not counted for these dates.</p>
      )}
      <Alert error={action.error} />
      {!data ? <Loading error={error} /> : data.length === 0 ? <p className="card">No records.</p> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr>{columns.map(c => <th key={c}>{c.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, x => x.toUpperCase())}</th>)}</tr></thead>
            <tbody>{data.map((row, i) => <tr key={i}>{columns.map(c => <td key={c}>{show(c, row[c])}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}

interface AdminNotice extends Notice { isActive: boolean }

function Notices() {
  const { data, error, reload } = useApi<AdminNotice[]>('/admin/notices')
  if (!data) return <Loading error={error} />
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Notices appear on the home page, where anyone can read them without signing in.
        Do not include personal or confidential information.</p>
      <NoticeForm onSaved={reload} />
      {!data.length && <p className="card">No notices yet.</p>}
      {data.map(n => <NoticeForm key={n.noticeId} notice={n} onSaved={reload} />)}
    </div>
  )
}

/** Adds a notice, or edits one. Each form shows its own result beside its button. */
function NoticeForm({ notice, onSaved }: { notice?: AdminNotice; onSaved: () => void }) {
  const action = useAction()
  return (
    <form className="card space-y-3" onSubmit={action.submit(async form => {
      const { title, message, isActive } = formValues(form)
      await api(notice ? `/admin/notices/${notice.noticeId}` : '/admin/notices',
        { method: notice ? 'PUT' : 'POST', body: { title, message, isActive: !notice || isActive === 'on' } })
      if (!notice) form.reset()
      onSaved()
    }, notice ? 'Notice saved.' : 'Notice added.')}>
      {notice && (
        <p className="text-sm text-slate-500">Posted {formatDate(notice.createdAt)} · <Badge value={notice.isActive ? 'Published' : 'Hidden'} /></p>
      )}
      <NoticeFields notice={notice} />
      {notice && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={notice.isActive} />Show on the home page
        </label>
      )}
      <button className="btn" disabled={action.busy}>{notice ? 'Save' : 'Add notice'}</button>
      <Alert error={action.error} done={action.done} />
    </form>
  )
}

function NoticeFields({ notice }: { notice?: AdminNotice }) {
  return (
    <>
      <Field label="Title" name="title" required maxLength={200} defaultValue={notice?.title} />
      <label className="label">Message
        <textarea className="input" name="message" rows={3} required maxLength={2000} defaultValue={notice?.message} />
      </label>
    </>
  )
}

function Messages() {
  const { data, error } = useApi<{ messageId: number; fullName: string; email: string; subject: string; message: string; createdAt: string }[]>('/admin/messages')
  if (!data) return <Loading error={error} />
  if (!data.length) return <p className="card">No messages.</p>
  return (
    <div className="space-y-3">
      {data.map(m => (
        <article key={m.messageId} className="card">
          <h2>{m.subject}</h2>
          <p className="text-sm text-slate-500">{m.fullName} · <a className="link" href={`mailto:${m.email}`}>{m.email}</a> · {formatDate(m.createdAt)}</p>
          <p className="mt-2 whitespace-pre-line break-words text-sm">{m.message}</p>
        </article>
      ))}
    </div>
  )
}
