import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import type { CourseDetail, CourseSummary, SessionItem } from '../lib/types'
import { Badge, Loading, formatDuration, useApi } from '../components/ui'
import { CourseCard, Progress, Thumbnail, cardGrid, isFinished, topicOf } from '../components/course'

const filters = {
  'All courses': () => true,
  'In progress': (c: CourseSummary) => !isFinished(c),
  'Completed': isFinished,
}

/** Only trainings the person has started appear here, each with its status. */
export function Dashboard() {
  const { data, error } = useApi<CourseSummary[]>('/courses')
  const [filter, setFilter] = useState<keyof typeof filters>('All courses')
  if (!data) return <Loading error={error} />
  const mine = data.filter(c => c.started)
  const shown = mine.filter(filters[filter])
  return (
    <div className="space-y-6">
      <div className="bleed -mt-6 bg-ink pt-8 text-white sm:-mt-8">
        <h1>My learning</h1>
        <div className="mt-6 flex flex-wrap gap-x-6">
          {(Object.keys(filters) as (keyof typeof filters)[]).map(name => (
            <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}
              className={`border-b-4 pb-2 text-sm font-bold ${filter === name ? 'border-white' : 'border-transparent text-slate-300'}`}>
              {name}
            </button>
          ))}
        </div>
      </div>
      {mine.length === 0
        ? <p className="card">You have not started any training yet. Choose a topic from the <Link className="link" to="/">training index</Link>.</p>
        : shown.length === 0 ? <p className="card">No courses here yet.</p>
        : <div className={cardGrid}>{shown.map(c => <CourseCard key={c.courseId} course={c} />)}</div>}
    </div>
  )
}

export function Search() {
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').trim()
  const { data, error } = useApi<CourseSummary[]>('/courses')
  if (!data) return <Loading error={error} />
  const needle = query.toLowerCase()
  const found = data.filter(c => `${c.title} ${c.description ?? ''}`.toLowerCase().includes(needle))
  return (
    <div className="space-y-6">
      <h1>{query ? `${found.length} ${found.length === 1 ? 'result' : 'results'} for “${query}”` : 'All courses'}</h1>
      {found.length === 0
        ? <p className="card">No courses match. Try another word or browse the <Link className="link" to="/">training index</Link>.</p>
        : <div className={cardGrid}>{found.map(c => <CourseCard key={c.courseId} course={c} />)}</div>}
    </div>
  )
}

/** The numbered list of sessions, shared by the course page and the player. */
export function Curriculum({ courseId, sessions, current }: { courseId: string; sessions: SessionItem[]; current?: string }) {
  return (
    <ol className="divide-y divide-slate-300">
      {sessions.map((s, i) => {
        const active = String(s.sessionId) === current
        return (
          <li key={s.sessionId}>
            <Link to={`/courses/${courseId}/sessions/${s.sessionId}`} aria-current={active ? 'page' : undefined}
              className={`flex items-start gap-3 px-4 py-3 text-sm ${active ? 'bg-indigo-100' : 'hover:bg-slate-100'}`}>
              <span aria-hidden="true" className={`mt-0.5 grid size-4 shrink-0 place-items-center border text-[10px] ${s.state === 'Completed' ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-ink'}`}>
                {s.state === 'Completed' ? '✓' : ''}
              </span>
              <span className="min-w-0 flex-1">{i + 1}. {s.title}
                <span className="block text-xs text-slate-500">▶ {formatDuration(s.durationSeconds)}{s.description ? ` · ${s.description}` : ''}</span>
              </span>
              <Badge value={s.state} />
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

export function CoursePage() {
  const { courseId } = useParams()
  const { has } = useAuth()
  const { data, error } = useApi<CourseDetail>(`/courses/${courseId}`)
  if (!data) return <Loading error={error} />
  const { course, sessions, assignmentId } = data
  const topic = topicOf(course.title)
  const resume = sessions.find(s => s.state !== 'Completed') ?? sessions[0]
  const total = sessions.reduce((sum, s) => sum + s.durationSeconds, 0)
  return (
    <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[1fr_22rem] lg:grid-rows-[auto_1fr]">
      <div className="bleed -mt-6 bg-ink py-8 text-white sm:-mt-8 lg:col-span-2">
        <div className="space-y-3 lg:pr-96">
          <p className="text-sm font-bold text-indigo-300">
            {!has('Administrator') && <><Link className="hover:underline" to="/dashboard">My learning</Link>{topic && ' › '}</>}
            {topic && <><Link className="hover:underline" to={`/training/${topic.slug}/video`}>{topic.name}</Link></>}
          </p>
          <h1>{course.title}</h1>
          {course.description && <p className="text-lg">{course.description}</p>}
          <p className="text-sm text-slate-300">{sessions.length} sessions · {Math.ceil(total / 60)} min total</p>
        </div>
      </div>

      <aside className="self-start border border-slate-300 bg-white shadow-lg lg:sticky lg:top-24 lg:col-start-2 lg:row-start-2 lg:-mt-40">
        <div className="hidden lg:block"><Thumbnail slug={topic?.slug} label={topic?.name ?? 'MCC'} /></div>
        <div className="space-y-4 p-5">
          <Progress course={course} />
          {resume && <Link className="btn w-full" to={`/courses/${courseId}/sessions/${resume.sessionId}`}>
            {course.started ? 'Continue learning' : 'Start course'}</Link>}
          <div className="space-y-2 border-t border-slate-300 pt-4">
            <h2 className="!text-base">Course assignment</h2>
            {assignmentId === null ? <p className="text-sm">No assignment has been allocated to you yet.</p>
              : course.isAssignmentUnlocked
                ? <Link className="btn-light w-full" to={`/courses/${courseId}/assignment`}>Open assignment</Link>
                : <p className="text-sm">🔒 Locked. Complete at least {course.minSessionsRequired} sessions to unlock it.</p>}
          </div>
        </div>
      </aside>

      <section className="space-y-3 lg:col-start-1 lg:row-start-2">
        <h2>Course content</h2>
        <div className="border border-slate-300"><Curriculum courseId={courseId!} sessions={sessions} /></div>
      </section>
    </div>
  )
}
