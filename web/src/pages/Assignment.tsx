import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import type { AssignmentView, Question } from '../lib/types'
import { Alert, Loading, useAction, useApi } from '../components/ui'

interface Answer { answerText: string; optionIds: number[] }
type Answers = Record<number, Answer>

export function Assignment() {
  const { courseId } = useParams()
  const { data, error } = useApi<AssignmentView>(`/courses/${courseId}/assignment`)
  if (!data) return <Loading error={error} />
  if (!data.canAnswer) {
    return (
      <div className="card space-y-2">
        <h1>{data.title}</h1>
        <p>You have used all {data.attemptsAllowed} attempt(s).</p>
        <Link className="link" to="/submissions">View my results</Link>
      </div>
    )
  }
  return <AssignmentForm assignment={data} />
}

const toPayload = (answers: Answers, ids: number[]) => ({
  answers: ids.map(id => ({ questionId: id, answerText: answers[id].answerText, optionIds: answers[id].optionIds })),
})
const isAnswered = (q: Question, a: Answer) =>
  q.questionType.endsWith('Choice') ? a.optionIds.length > 0 : a.answerText.trim().length > 0

function AssignmentForm({ assignment }: { assignment: AssignmentView }) {
  const navigate = useNavigate()
  const { assignmentId, questions } = assignment
  const [answers, setAnswers] = useState<Answers>(() => Object.fromEntries(questions.map(q =>
    [q.questionId, { answerText: q.answerText ?? '', optionIds: q.selectedOptionIds }])))
  const [saveState, setSaveState] = useState('')
  const [confirming, setConfirming] = useState(false)
  const latest = useRef(answers)
  const dirty = useRef(new Set<number>())
  const queue = useRef(Promise.resolve()) // saves run one after another
  const timer = useRef<number>(undefined)
  const submitting = useRef(false)
  const { busy, error, run } = useAction()

  const save = () => {
    window.clearTimeout(timer.current)
    queue.current = queue.current.then(async () => {
      const ids = [...dirty.current]
      if (ids.length === 0 || submitting.current) return
      dirty.current.clear()
      setSaveState('Saving…')
      try {
        await api(`/assignments/${assignmentId}/draft`, { method: 'PUT', body: toPayload(latest.current, ids) })
        setSaveState('Draft saved')
      } catch (e) {
        ids.forEach(id => dirty.current.add(id))
        setSaveState(`Not saved: ${(e as Error).message}`)
      }
    })
  }
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => () => saveRef.current(), []) // save when leaving the page

  const change = (id: number, answer: Answer) => {
    latest.current = { ...latest.current, [id]: answer }
    setAnswers(latest.current)
    setConfirming(false)
    dirty.current.add(id)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => saveRef.current(), 1500)
  }

  const missing = questions.filter(q => q.isRequired && !isAnswered(q, answers[q.questionId])).length

  const submit = () => run(async () => {
    window.clearTimeout(timer.current)
    submitting.current = true
    try {
      await queue.current
      const result = await api<{ submissionId: number }>(`/assignments/${assignmentId}/submit`, {
        method: 'POST', body: toPayload(latest.current, questions.map(q => q.questionId)),
      })
      dirty.current.clear()
      navigate(`/submissions/${result.submissionId}`, { replace: true })
    } catch (e) {
      submitting.current = false
      throw e
    }
  })

  return (
    <form className="mx-auto max-w-3xl space-y-4" onSubmit={e => { e.preventDefault(); setConfirming(true) }}>
      <h1>{assignment.title}</h1>
      {assignment.instructions && <p className="whitespace-pre-line text-slate-600">{assignment.instructions}</p>}
      <p className="text-sm text-slate-500">Attempt {assignment.attemptsUsed + 1} of {assignment.attemptsAllowed}</p>
      {questions.map((q, i) => {
        const answer = answers[q.questionId]
        return (
          <fieldset key={q.questionId} className="card space-y-2">
            <legend className="sr-only">Question {i + 1}</legend>
            <p id={`q${q.questionId}`} className="whitespace-pre-line font-medium">{i + 1}. {q.questionText}
              {q.isRequired && <span className="text-red-600"> *</span>}
              <span className="ml-2 text-xs font-normal text-slate-500">({q.marks} marks)</span></p>
            {q.questionType.endsWith('Choice') ? q.options.map(o => {
              const single = q.questionType === 'SingleChoice'
              const checked = answer.optionIds.includes(o.optionId)
              return (
                <label key={o.optionId} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                  <input type={single ? 'radio' : 'checkbox'} name={`q${q.questionId}`} checked={checked} className="mt-0.5"
                    onChange={() => change(q.questionId, {
                      ...answer,
                      optionIds: single ? [o.optionId]
                        : checked ? answer.optionIds.filter(id => id !== o.optionId) : [...answer.optionIds, o.optionId],
                    })} />
                  {o.optionText}
                </label>
              )
            }) : (
              <textarea className="input" aria-labelledby={`q${q.questionId}`} maxLength={20000}
                rows={q.questionType === 'LongText' ? 6 : 2} value={answer.answerText}
                onChange={e => change(q.questionId, { ...answer, answerText: e.target.value })} />
            )}
          </fieldset>
        )
      })}
      <p role="status" className="text-sm text-slate-500">{saveState}</p>
      <Alert error={error} />
      {confirming ? (
        <div className="card space-y-3 border-amber-300 bg-amber-50">
          <p>{missing > 0 ? `${missing} required question(s) are unanswered.` : 'Submit your answers? You cannot edit them afterwards.'}</p>
          <div className="flex gap-2">
            {missing === 0 && <button type="button" className="btn" disabled={busy} onClick={() => void submit()}>Confirm submit</button>}
            <button type="button" className="btn-light" onClick={() => setConfirming(false)}>Keep editing</button>
          </div>
        </div>
      ) : <button className="btn w-full sm:w-auto">Review and submit</button>}
    </form>
  )
}
