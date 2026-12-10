import { Link, useParams } from 'react-router-dom'
import { download } from '../lib/api'
import { topics } from '../lib/topics'
import type { CourseDetail, CourseSummary } from '../lib/types'
import { Alert, Badge, Loading, formatDuration, useAction, useApi } from '../components/ui'
import { Thumbnail, cardGrid } from '../components/course'

function useTopic() {
  const { slug } = useParams()
  return topics.find(t => t.slug === slug)
}

export function TopicPdfs() {
  const topic = useTopic()
  const { data, error } = useApi<string[]>(topic ? `/resources/${topic.slug}/pdf` : null)
  const action = useAction()
  if (!topic) return <p className="card">Unknown training topic.</p>
  return (
    <div className="space-y-4">
      <Link className="link text-sm" to="/">← Training index</Link>
      <h1>{topic.name}: PDF</h1>
      <Alert error={action.error} />
      {!data ? <Loading error={error} />
        : data.length === 0 ? <p className="card">No PDF documents have been added yet.</p>
        : <ul className="space-y-2">
            {data.map(name => (
              <li key={name} className="card flex flex-wrap items-center justify-between gap-2 !py-3">
                <span>{name}</span>
                <button className="btn" disabled={action.busy}
                  onClick={() => void action.run(() => download(`/resources/${topic.slug}/pdf/${encodeURIComponent(name)}`, name))}>
                  Download
                </button>
              </li>
            ))}
          </ul>}
    </div>
  )
}

export function TopicVideos() {
  const topic = useTopic()
  const { data, error } = useApi<CourseSummary[]>(topic ? '/courses' : null)
  if (!topic) return <p className="card">Unknown training topic.</p>
  if (!data) return <Loading error={error} />
  const courses = data.filter(c => topic.prefixes.some(p => c.title.toLowerCase().startsWith(p)))
  return (
    <div className="space-y-4">
      <Link className="link text-sm" to="/">← Training index</Link>
      <h1>{topic.name}: Video</h1>
      {courses.length === 0 && <p className="card">No videos have been published yet.</p>}
      {courses.map(c => (
        <section key={c.courseId} className="space-y-3">
          <h2><Link className="link" to={`/courses/${c.courseId}`}>{c.title}</Link></h2>
          <Recordings courseId={c.courseId} slug={topic.slug} />
        </section>
      ))}
    </div>
  )
}

function Recordings({ courseId, slug }: { courseId: number; slug: string }) {
  const { data, error } = useApi<CourseDetail>(`/courses/${courseId}`)
  if (!data) return <Loading error={error} />
  return (
    <ul className={cardGrid}>
      {data.sessions.map(s => (
        <li key={s.sessionId}>
          <Link to={`/courses/${courseId}/sessions/${s.sessionId}`}
            className="group flex h-full flex-col gap-2">
            <div className="border border-slate-300 group-hover:brightness-90"><Thumbnail slug={slug} label="▶" /></div>
            <span className="font-bold group-hover:text-indigo-700">{s.title}</span>
            <span className="flex-1 text-xs text-slate-500">{formatDuration(s.durationSeconds)} · {s.description}</span>
            <span><Badge value={s.state} /></span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
