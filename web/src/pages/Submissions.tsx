import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { SubmissionDetail, SubmissionSummary } from '../lib/types'
import { Alert, Badge, Loading, formValues, formatDate, useAction, useApi } from '../components/ui'

const score = (s: SubmissionSummary) => {
  if (s.totalScore === null) return '—'
  const result = s.passMarks === null ? '' : s.totalScore >= s.passMarks ? ' (Pass)' : ' (Not passed)'
  return `${s.totalScore}${result}`
}

function SubmissionTable({ rows, showName }: { rows: SubmissionSummary[]; showName?: boolean }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr>{showName && <th>Staff</th>}<th>Course</th><th>Attempt</th><th>Submitted</th><th>Status</th><th>Score</th><th /></tr></thead>
        <tbody>
          {rows.map(s => (
            <tr key={s.submissionId}>
              {showName && <td>{s.fullName}</td>}
              <td>{s.courseTitle}</td><td>{s.attemptNo}</td><td>{formatDate(s.submittedAt)}</td>
              <td><Badge value={s.status} /></td><td>{score(s)}</td>
              <td><Link className="link" to={`/submissions/${s.submissionId}`}>{showName ? 'Score' : 'View'}</Link></td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={7}>Nothing to show.</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

export function MyResults() {
  const { data, error } = useApi<SubmissionSummary[]>('/submissions/mine')
  if (!data) return <Loading error={error} />
  return <div className="space-y-4"><h1>My Results</h1><SubmissionTable rows={data} /></div>
}

export function Evaluate() {
  const { data, error } = useApi<SubmissionSummary[]>('/submissions/pending')
  if (!data) return <Loading error={error} />
  return <div className="space-y-4"><h1>Waiting for evaluation</h1><SubmissionTable rows={data} showName /></div>
}

export function SubmissionPage() {
  const { id } = useParams()
  const { has } = useAuth()
  const { data, error, reload } = useApi<SubmissionDetail>(`/submissions/${id}`)
  const action = useAction()
  if (!data) return <Loading error={error} />
  const { submission, answers } = data
  const canScore = has('Evaluator', 'Administrator')

  return (
    <form className="mx-auto max-w-3xl space-y-4" onSubmit={action.submit(async form => {
      const values = formValues(form)
      const scored = answers.filter(a => values[`marks${a.answerId}`] !== '').map(a => ({
        answerId: a.answerId, marks: Number(values[`marks${a.answerId}`]), comment: values[`comment${a.answerId}`],
      }))
      if (scored.length === 0) throw new Error('Enter marks for at least one answer.')
      await api(`/submissions/${id}/evaluation`, { method: 'PUT', body: { answers: scored } })
      reload()
    }, 'Scores saved.')}>
      <h1>{submission.assignmentTitle}</h1>
      <p className="text-sm text-slate-600">{submission.courseTitle} · {submission.fullName} · Attempt {submission.attemptNo} ·{' '}
        {formatDate(submission.submittedAt)}</p>
      <p>Status: <Badge value={submission.status} /> <span className="ml-3 font-semibold">Total: {score(submission)}</span></p>
      {answers.map((a, i) => (
        <section key={a.answerId} className="card space-y-2">
          <p className="whitespace-pre-line font-medium">{i + 1}. {a.questionText}</p>
          <p className="whitespace-pre-line rounded-lg bg-slate-100 p-3 text-sm">
            {a.selectedOptions.length ? a.selectedOptions.join(', ') : a.answerText || 'No answer'}</p>
          {canScore ? (
            <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
              <label className="label">Marks / {a.maxMarks}
                <input className="input" type="number" name={`marks${a.answerId}`} min={0} max={a.maxMarks} step="0.5"
                  defaultValue={a.marksAwarded ?? ''} /></label>
              <label className="label">Comment
                <input className="input" name={`comment${a.answerId}`} maxLength={2000} defaultValue={a.evaluatorComment ?? ''} /></label>
            </div>
          ) : (
            <p className="text-sm">Marks: <b>{a.marksAwarded ?? 'Pending'}</b> / {a.maxMarks}
              {a.evaluatorComment && <span className="block text-slate-600">Feedback: {a.evaluatorComment}</span>}</p>
          )}
        </section>
      ))}
      <Alert error={action.error} done={action.done} />
      {canScore && <button className="btn" disabled={action.busy}>Save scores</button>}
    </form>
  )
}
