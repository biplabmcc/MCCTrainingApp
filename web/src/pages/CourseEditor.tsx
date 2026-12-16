import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { Alert, Badge, Field, Loading, formValues, formatDuration, useAction, useApi } from '../components/ui'
import type { Course, UserRow } from './Admin'

interface Session {
  sessionId: number; title: string; description: string | null; driveFileId: string
  durationSeconds: number; sortOrder: number; isActive: boolean
}
interface Assignment { assignmentId: number; title: string; instructions: string | null; maxAttempts: number; passMarks: number | null; status: string }
interface Question {
  questionId: number; questionText: string; questionType: string; marks: number; isRequired: boolean; sortOrder: number
  isActive: boolean; options: { optionId: number; optionText: string; isCorrect: boolean }[]
}
interface Enrollment { enrollmentId: number; userId: number; fullName: string; email: string; extraAttempts: number }

function StatusSelect({ value }: { value: string }) {
  return <label className="label">Status<select className="input" name="status" defaultValue={value}>
    <option>Draft</option><option>Published</option><option>Archived</option></select></label>
}

export function CourseEditor() {
  const courseId = Number(useParams().courseId)
  const course = useApi<Course>(`/admin/courses/${courseId}`)
  const action = useAction()
  if (!course.data) return <Loading error={course.error} />
  const c = course.data

  return (
    <div className="space-y-6">
      <Link className="link text-sm" to="/admin">← Administration</Link>
      <h1>{c.title} <Badge value={c.status} /></h1>
      <p className="text-sm text-slate-600">Add sessions, add the assignment and its questions, publish both, then allocate the assignment to learners under Administration → Allocate assignments.</p>

      <form className="card grid gap-3 sm:grid-cols-2" onSubmit={action.submit(async form => {
        await api(`/admin/courses/${courseId}`, { method: 'PUT', body: asNumbers(formValues(form), 'minSessionsRequired', 'completionThresholdPercent') })
        course.reload()
      }, 'Course saved.')}>
        <h2 className="sm:col-span-2">Course details</h2>
        <Field label="Title" name="title" defaultValue={c.title} required />
        <Field label="Description" name="description" defaultValue={c.description ?? ''} />
        <Field label="Sessions required to unlock" name="minSessionsRequired" type="number" min={2} defaultValue={c.minSessionsRequired} required />
        <Field label="Watched % to complete" name="completionThresholdPercent" type="number" min={1} max={100} defaultValue={c.completionThresholdPercent} required />
        <StatusSelect value={c.status} />
        <div className="self-end"><button className="btn" disabled={action.busy}>Save course</button></div>
        <div className="sm:col-span-2"><Alert error={action.error} done={action.done} /></div>
      </form>

      <Sessions courseId={courseId} />
      <AssignmentSection courseId={courseId} />
      <Enrollments courseId={courseId} />
    </div>
  )
}

const asNumbers = (values: Record<string, string>, ...keys: string[]) =>
  ({ ...values, ...Object.fromEntries(keys.map(k => [k, Number(values[k])])) })

function Sessions({ courseId }: { courseId: number }) {
  const { data, error, reload } = useApi<Session[]>(`/admin/sessions?courseId=${courseId}`)
  const [editing, setEditing] = useState<Session | null>(null)
  const action = useAction()
  if (!data) return <Loading error={error} />

  return (
    <section className="space-y-3">
      <h2>Recorded sessions</h2>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>#</th><th>Title</th><th>Length</th><th>State</th><th /></tr></thead>
          <tbody>{data.map(s => (
            <tr key={s.sessionId}><td>{s.sortOrder}</td><td>{s.title}</td><td>{formatDuration(s.durationSeconds)}</td>
              <td><Badge value={s.isActive ? 'Active' : 'Inactive'} /></td>
              <td><button className="btn-light" onClick={() => setEditing(s)}>Edit</button></td></tr>
          ))}</tbody>
        </table>
      </div>
      <form key={editing?.sessionId ?? `new${data.length}`} className="card grid gap-3 sm:grid-cols-2" onSubmit={action.submit(async form => {
        const { minutes, seconds, isActive, sortOrder, ...rest } = formValues(form)
        const body = {
          ...rest, courseId, sortOrder: Number(sortOrder), isActive: isActive === 'on',
          durationSeconds: Number(minutes) * 60 + Number(seconds),
        }
        await api(editing ? `/admin/sessions/${editing.sessionId}` : '/admin/sessions', { method: editing ? 'PUT' : 'POST', body })
        form.reset(); setEditing(null); reload()
      }, 'Session saved.')}>
        <h2 className="sm:col-span-2">{editing ? 'Edit session' : 'Add session'}</h2>
        <Field label="Title" name="title" defaultValue={editing?.title} required />
        <Field label="Google Drive link or file ID" name="driveFile" defaultValue={editing?.driveFileId} required />
        <Field label="Description" name="description" defaultValue={editing?.description ?? ''} />
        <Field label="Order" name="sortOrder" type="number" defaultValue={editing?.sortOrder ?? data.length + 1} required />
        <Field label="Length: minutes" name="minutes" type="number" min={0} defaultValue={editing ? Math.floor(editing.durationSeconds / 60) : ''} required />
        <Field label="Length: seconds" name="seconds" type="number" min={0} max={59} defaultValue={editing ? editing.durationSeconds % 60 : 0} required />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={editing?.isActive ?? true} />Active</label>
        <div className="flex gap-2"><button className="btn" disabled={action.busy}>Save session</button>
          {editing && <button type="button" className="btn-light" onClick={() => setEditing(null)}>Cancel</button>}</div>
        <div className="sm:col-span-2"><Alert error={action.error} done={action.done} /></div>
      </form>
    </section>
  )
}

function AssignmentSection({ courseId }: { courseId: number }) {
  const { data, error, reload } = useApi<Assignment[]>(`/admin/assignments?courseId=${courseId}`)
  const action = useAction()
  if (!data) return <Loading error={error} />
  const a = data[0]
  return (
    <section className="space-y-3">
      <h2>Course assignment</h2>
      <form key={a?.assignmentId ?? 'new'} className="card grid gap-3 sm:grid-cols-2" onSubmit={action.submit(async form => {
        const v = formValues(form)
        const body = { ...v, courseId, maxAttempts: Number(v.maxAttempts), passMarks: v.passMarks ? Number(v.passMarks) : null }
        await api(a ? `/admin/assignments/${a.assignmentId}` : '/admin/assignments', { method: a ? 'PUT' : 'POST', body })
        reload()
      }, 'Assignment saved.')}>
        <Field label="Title" name="title" defaultValue={a?.title} required />
        <Field label="Instructions" name="instructions" defaultValue={a?.instructions ?? ''} />
        <Field label="Attempts allowed" name="maxAttempts" type="number" min={1} defaultValue={a?.maxAttempts ?? 1} required />
        <Field label="Pass marks (optional)" name="passMarks" type="number" min={0} step="0.5" defaultValue={a?.passMarks ?? ''} />
        {a && <StatusSelect value={a.status} />}
        <div className="self-end"><button className="btn" disabled={action.busy}>{a ? 'Save assignment' : 'Create assignment'}</button></div>
        <div className="sm:col-span-2"><Alert error={action.error} done={action.done} /></div>
      </form>
      {a && <Questions assignmentId={a.assignmentId} />}
    </section>
  )
}

function Questions({ assignmentId }: { assignmentId: number }) {
  const { data, error, reload } = useApi<Question[]>(`/admin/questions?assignmentId=${assignmentId}`)
  const [editing, setEditing] = useState<Question | null>(null)
  const [added, setAdded] = useState(0)
  if (!data) return <Loading error={error} />
  return (
    <div className="space-y-3">
      <ol className="space-y-2">{data.map((q, i) => (
        <li key={q.questionId} className="card flex flex-wrap items-center justify-between gap-2 !py-3">
          <span className="text-sm">{i + 1}. {q.questionText} <span className="text-slate-500">({q.questionType}, {q.marks} marks)</span>
            {!q.isActive && <Badge value="Inactive" />}</span>
          <button className="btn-light" onClick={() => setEditing(q)}>Edit</button>
        </li>
      ))}</ol>
      <QuestionForm key={editing?.questionId ?? `new${added}`} assignmentId={assignmentId} question={editing}
        nextOrder={data.length + 1} onCancel={() => setEditing(null)}
        onSaved={() => { setEditing(null); setAdded(n => n + 1); reload() }} />
    </div>
  )
}

interface OptionDraft { optionId: number | null; optionText: string; isCorrect: boolean }
const blank = (): OptionDraft => ({ optionId: null, optionText: '', isCorrect: false })

function QuestionForm({ assignmentId, question, nextOrder, onSaved, onCancel }: {
  assignmentId: number; question: Question | null; nextOrder: number; onSaved: () => void; onCancel: () => void
}) {
  const [type, setType] = useState(question?.questionType ?? 'SingleChoice')
  const [options, setOptions] = useState<OptionDraft[]>(question?.options.length ? question.options : [blank(), blank()])
  const action = useAction()
  const choice = type.endsWith('Choice')
  const patch = (i: number, change: Partial<OptionDraft>) => setOptions(options.map((o, n) => n === i ? { ...o, ...change }
    : change.isCorrect && type === 'SingleChoice' ? { ...o, isCorrect: false } : o))

  return (
    <form className="card grid gap-3 sm:grid-cols-2" onSubmit={action.submit(async form => {
      const v = formValues(form)
      const body = {
        assignmentId, questionType: type, questionText: v.questionText, marks: Number(v.marks), sortOrder: Number(v.sortOrder),
        isRequired: v.isRequired === 'on', isActive: v.isActive === 'on', options: choice ? options : null,
      }
      await api(question ? `/admin/questions/${question.questionId}` : '/admin/questions', { method: question ? 'PUT' : 'POST', body })
      onSaved()
    })}>
      <h2 className="sm:col-span-2">{question ? 'Edit question' : 'Add question'}</h2>
      <label className="label sm:col-span-2">Question
        <textarea className="input" name="questionText" rows={2} maxLength={2000} defaultValue={question?.questionText} required /></label>
      <label className="label">Type<select className="input" value={type} disabled={!!question} onChange={e => {
        setType(e.target.value); setOptions(options.map(o => ({ ...o, isCorrect: false })))
      }}>
        <option value="SingleChoice">Single choice</option><option value="MultipleChoice">Multiple choice</option>
        <option value="ShortText">Short text</option><option value="LongText">Long text</option></select></label>
      <Field label="Marks" name="marks" type="number" min={0} step="0.5" defaultValue={question?.marks ?? 1} required />
      <Field label="Order" name="sortOrder" type="number" defaultValue={question?.sortOrder ?? nextOrder} required />
      <div className="flex items-end gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="isRequired" defaultChecked={question?.isRequired ?? true} />Required</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="isActive" defaultChecked={question?.isActive ?? true} />Active</label>
      </div>
      {choice && (
        <div className="space-y-2 sm:col-span-2">
          <p className="text-sm font-medium">Options (mark the correct answer; used for automatic scoring)</p>
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type={type === 'SingleChoice' ? 'radio' : 'checkbox'} checked={o.isCorrect} aria-label={`Option ${i + 1} is correct`}
                onChange={e => patch(i, { isCorrect: e.target.checked })} />
              <input className="input !mt-0" aria-label={`Option ${i + 1}`} value={o.optionText} required
                onChange={e => patch(i, { optionText: e.target.value })} />
              {options.length > 2 && <button type="button" className="btn-light" onClick={() => setOptions(options.filter((_, n) => n !== i))}>Remove</button>}
            </div>
          ))}
          <button type="button" className="btn-light" onClick={() => setOptions([...options, blank()])}>Add option</button>
        </div>
      )}
      <div className="sm:col-span-2"><Alert error={action.error} /></div>
      <div className="flex gap-2"><button className="btn" disabled={action.busy}>Save question</button>
        {question && <button type="button" className="btn-light" onClick={onCancel}>Cancel</button>}</div>
    </form>
  )
}

function Enrollments({ courseId }: { courseId: number }) {
  const { data, error, reload } = useApi<Enrollment[]>(`/admin/enrollments?courseId=${courseId}`)
  const users = useApi<UserRow[]>('/admin/users')
  const [selected, setSelected] = useState<number[]>([])
  const action = useAction()
  if (!data || !users.data) return <Loading error={error || users.error} />
  const available = users.data.filter(u => u.isActive && !data.some(e => e.userId === u.userId))
  const change = (path: string, method: string, body?: unknown) => action.run(async () => { await api(path, { method, body }); reload() })

  return (
    <section className="space-y-3">
      <h2>Enrolled staff ({data.length})</h2>
      <div className="card space-y-2">
        <label className="label">Add staff (hold Ctrl to select several)
          <select className="input" multiple size={6} value={selected.map(String)}
            onChange={e => setSelected([...e.target.selectedOptions].map(o => Number(o.value)))}>
            {available.map(u => <option key={u.userId} value={u.userId}>{u.fullName} ({u.email})</option>)}
          </select></label>
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={action.busy || !selected.length}
            onClick={() => { void change('/admin/enrollments', 'POST', { courseId, userIds: selected }); setSelected([]) }}>Enrol selected</button>
          <button className="btn-light" disabled={!available.length} onClick={() => setSelected(available.map(u => u.userId))}>Select all</button>
        </div>
      </div>
      <Alert error={action.error} />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Email</th><th>Extra attempts</th><th /></tr></thead>
          <tbody>{data.map(e => (
            <tr key={e.enrollmentId}><td>{e.fullName}</td><td>{e.email}</td>
              <td className="whitespace-nowrap">{e.extraAttempts}
                <button className="btn-light ml-2" disabled={action.busy}
                  onClick={() => void change(`/admin/enrollments/${e.enrollmentId}`, 'PUT', { extraAttempts: e.extraAttempts + 1 })}>+1</button></td>
              <td><button className="btn-light" disabled={action.busy}
                onClick={() => void change(`/admin/enrollments/${e.enrollmentId}`, 'DELETE')}>Remove</button></td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  )
}
