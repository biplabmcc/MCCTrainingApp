import { Link } from 'react-router-dom'
import type { MyAssignment } from '../lib/types'
import { Badge, Loading, useApi } from '../components/ui'

/** One card per subject with an allocated assignment or started training. */
export function MyAssignments() {
  const { data, error } = useApi<MyAssignment[]>('/assignments')
  if (!data) return <Loading error={error} />
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1>My assignments</h1>
      {data.length === 0
        ? <p className="card">You have no assignments or started training yet. Choose a topic from the <Link className="link" to="/">training index</Link>.</p>
        : <ul className="space-y-3">{data.map(a => <Item key={a.courseId} item={a} />)}</ul>}
    </div>
  )
}

function Item({ item: a }: { item: MyAssignment }) {
  const locked = a.assignmentId !== null && !a.isUnlocked
  return (
    <li className="card space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="!text-base">{a.courseTitle}</h2>
        {a.assignmentId !== null && <Badge value={locked && a.status === 'NotStarted' ? 'Locked' : a.status} />}
      </div>
      {a.assignmentId === null
        ? <p className="text-sm text-slate-600">No assignment has been allocated to you for this subject yet.</p>
        : <p className="text-sm">{a.title}</p>}
      {locked && <p className="text-sm text-slate-600">
        🔒 Complete at least {a.minSessionsRequired} sessions to unlock it. You have completed {a.completedSessions}.</p>}
      {a.attemptsUsed > 0 && <p className="text-xs text-slate-500">{a.attemptsUsed} of {a.attemptsAllowed} attempt(s) used</p>}
      <div className="flex flex-wrap gap-2">
        {a.canAnswer && <Link className="btn" to={`/courses/${a.courseId}/assignment`}>
          {a.status === 'Draft' ? 'Continue assignment' : a.attemptsUsed > 0 ? 'Try again' : 'Start assignment'}</Link>}
        {a.lastSubmissionId !== null && <Link className="btn-light" to={`/submissions/${a.lastSubmissionId}`}>View result</Link>}
        {locked && <Link className="btn-light" to={`/courses/${a.courseId}`}>Go to sessions</Link>}
      </div>
    </li>
  )
}
