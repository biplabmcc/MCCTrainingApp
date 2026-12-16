import { useState } from 'react'
import { api } from '../lib/api'
import { Alert, Badge, Loading, useAction, useApi } from '../components/ui'

interface Allocatable { assignmentId: number; courseTitle: string; title: string; allocatedCount: number }
interface Row { userId: number; fullName: string; email: string; isAllocated: boolean; status: string | null }

export function AdminAllocations() {
  const { data, error, reload } = useApi<Allocatable[]>('/admin/allocations/assignments')
  const [id, setId] = useState('')
  if (!data) return <Loading error={error} />
  if (!data.length) return <p className="card">No published assignments yet. Publish a course and its assignment under Courses first.</p>
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Only the learners you allocate can see and answer an assignment.
        It appears on their My assignments page.</p>
      <label className="label">Assignment
        <select className="input" value={id} onChange={e => setId(e.target.value)}>
          <option value="">Choose an assignment</option>
          {data.map(a => <option key={a.assignmentId} value={a.assignmentId}>
            {a.courseTitle}: {a.title} ({a.allocatedCount} allocated)</option>)}
        </select>
      </label>
      {id && <Learners key={id} assignmentId={id} onChanged={reload} />}
    </div>
  )
}

function Learners({ assignmentId, onChanged }: { assignmentId: string; onChanged: () => void }) {
  const path = `/admin/assignments/${assignmentId}/allocations`
  const { data, error, reload } = useApi<Row[]>(path)
  const action = useAction()
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  if (!data) return <Loading error={error} />

  const shown = data.filter(r => `${r.fullName} ${r.email}`.toLowerCase().includes(search.toLowerCase()))
  const open = shown.filter(r => !r.isAllocated).map(r => r.userId)
  const allPicked = open.length > 0 && open.every(id => picked.includes(id))
  const refresh = () => { reload(); onChanged() }

  const allocate = () => action.run(async () => {
    await api(path, { method: 'POST', body: { userIds: picked } })
    setPicked([]); refresh()
  }, 'Assignment allocated.')
  const withdraw = (userId: number) => action.run(async () => {
    await api(`${path}/${userId}`, { method: 'DELETE' })
    refresh()
  }, 'Allocation withdrawn.')

  return (
    <div className="space-y-3">
      <input className="input" aria-label="Search learners" placeholder="Search name or email" value={search}
        onChange={e => setSearch(e.target.value)} />
      <button className="btn" disabled={action.busy || picked.length === 0} onClick={() => void allocate()}>
        Allocate to {picked.length} selected</button>
      <Alert error={action.error} done={action.done} />
      {shown.length === 0 ? <p className="card">No learners found.</p> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr>
              <th><input type="checkbox" aria-label="Select all shown learners not yet allocated" checked={allPicked}
                disabled={open.length === 0}
                onChange={() => setPicked(allPicked ? picked.filter(id => !open.includes(id)) : [...new Set([...picked, ...open])])} /></th>
              <th>Name</th><th>Email</th><th>Allocation</th><th>Progress</th><th />
            </tr></thead>
            <tbody>{shown.map(r => (
              <tr key={r.userId}>
                <td><input type="checkbox" aria-label={`Select ${r.fullName}`} disabled={r.isAllocated}
                  checked={picked.includes(r.userId)}
                  onChange={e => setPicked(e.target.checked ? [...picked, r.userId] : picked.filter(id => id !== r.userId))} /></td>
                <td>{r.fullName}</td><td>{r.email}</td>
                <td><Badge value={r.isAllocated ? 'Active' : 'Not allocated'} /></td>
                <td>{r.status ? <Badge value={r.status} /> : '—'}</td>
                <td>{r.isAllocated && (r.status === null || r.status === 'Draft') && (
                  <button className="btn-light" disabled={action.busy} aria-label={`Withdraw from ${r.fullName}`}
                    onClick={() => void withdraw(r.userId)}>Withdraw</button>)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  )
}
