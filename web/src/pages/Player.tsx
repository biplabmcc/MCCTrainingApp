import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import type { CourseDetail } from '../lib/types'
import { Alert, Loading, useApi } from '../components/ui'
import { Progress } from '../components/course'
import { Curriculum } from './Courses'

interface Playback { streamUrl: string; lastPositionSeconds: number; watchedRanges: number[][] }
type Range = [number, number]

function merge(ranges: Range[]): Range[] {
  const result: Range[] = []
  for (const [start, end] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const last = result[result.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else if (end > start) result.push([start, end])
  }
  return result
}

export function Player() {
  const { courseId, sessionId } = useParams()
  // The key gives each session its own tracking state.
  return <SessionPlayer key={sessionId} courseId={courseId!} sessionId={sessionId!} />
}

function SessionPlayer({ courseId, sessionId }: { courseId: string; sessionId: string }) {
  const course = useApi<CourseDetail>(`/courses/${courseId}`)
  const [playback, setPlayback] = useState<Playback>()
  const [error, setError] = useState('')
  const [completed, setCompleted] = useState(false)
  const watched = useRef<Range[]>([])
  const open = useRef<Range | null>(null) // the stretch currently being played
  const position = useRef(0)

  const load = useCallback(() => {
    api<Playback>(`/sessions/${sessionId}/playback-token`, { method: 'POST' })
      .then(p => { position.current = p.lastPositionSeconds; setPlayback(p) })
      .catch((e: Error) => setError(e.message))
  }, [sessionId])
  useEffect(load, [load])

  // Everything watched on this page is resent; the server counts only what is new.
  const report = useCallback(() => {
    const current = open.current ? [open.current] : []
    const ranges = merge([...watched.current, ...current].map(([a, b]) => [Math.floor(a), Math.round(b)] as Range))
    if (ranges.length === 0) return
    api<{ completed: boolean }>(`/sessions/${sessionId}/progress`, {
      method: 'PUT', keepalive: true, body: { ranges, lastPositionSeconds: Math.floor(position.current) },
    })
      .then(r => { setCompleted(r.completed); setError('') })
      .catch((e: Error) => setError(`Progress not saved: ${e.message}`))
  }, [sessionId])

  useEffect(() => {
    const timer = setInterval(() => { if (open.current) report() }, 15000)
    window.addEventListener('pagehide', report)
    return () => { clearInterval(timer); window.removeEventListener('pagehide', report); report() }
  }, [report])

  const close = () => {
    if (open.current) watched.current = merge([...watched.current, open.current])
    open.current = null
  }

  const onTimeUpdate = (video: HTMLVideoElement) => {
    const now = video.currentTime
    position.current = now
    if (video.paused || video.seeking) return
    const range = open.current
    // A jump larger than normal playback is a seek: start a new stretch.
    if (range && now >= range[1] && now - range[1] < 3) range[1] = now
    else { close(); open.current = [now, now] }
  }

  // Refresh the sidebar ticks and progress once this session counts as completed.
  const reloadCourse = course.reload
  useEffect(() => { if (completed) reloadCourse() }, [completed, reloadCourse])

  const sessions = course.data?.sessions ?? []
  const index = sessions.findIndex(s => String(s.sessionId) === sessionId)
  const session = sessions[index]
  const next = sessions[index + 1]

  if (!playback) return <Loading error={error} />
  return (
    <div className="bleed -my-6 !px-0 sm:-my-8 lg:grid lg:grid-cols-[1fr_24rem]">
      <div className="min-w-0">
        <div className="bg-ink">
          <video className="aspect-video max-h-[75vh] w-full bg-black" src={playback.streamUrl} controls playsInline preload="metadata"
            controlsList="nodownload" onContextMenu={e => e.preventDefault()}
            onLoadedMetadata={e => {
              const v = e.currentTarget
              if (position.current > 0 && position.current < v.duration - 5) v.currentTime = position.current
            }}
            onTimeUpdate={e => onTimeUpdate(e.currentTarget)}
            onSeeking={close}
            onRateChange={e => { if (e.currentTarget.playbackRate > 2) e.currentTarget.playbackRate = 2 }}
            onPause={() => { close(); report() }}
            onEnded={() => { close(); report() }}
            onError={() => setError('The video could not be played. If the page has been open for a long time, reload it.')} />
        </div>
        <div className="space-y-4 p-4 sm:p-6">
          <Link className="link text-sm" to={`/courses/${courseId}`}>← {course.data?.course.title ?? 'Back to course'}</Link>
          <h1>{session?.title ?? 'Session'}</h1>
          {session?.description && <p className="text-slate-600">{session.description}</p>}
          <Alert error={error} />
          <Alert done={completed || session?.state === 'Completed' ? '✓ Session completed.' : ''} />
          <div className="flex flex-wrap justify-between gap-2">
            <button className="btn-light" onClick={() => { setError(''); load() }}>Reload video</button>
            {next && <Link className="btn" to={`/courses/${courseId}/sessions/${next.sessionId}`}>Next session →</Link>}
          </div>
        </div>
      </div>
      <aside className="border-slate-300 lg:border-l">
        <div className="space-y-2 border-y border-slate-300 p-4 lg:border-t-0">
          <h2 className="!text-base">Course content</h2>
          {course.data && <Progress course={course.data.course} />}
        </div>
        <Curriculum courseId={courseId} sessions={sessions} current={sessionId} />
        {course.data && course.data.assignmentId !== null && course.data.course.isAssignmentUnlocked &&
          <div className="border-t border-slate-300 p-4"><Link className="btn w-full" to={`/courses/${courseId}/assignment`}>Open assignment</Link></div>}
      </aside>
    </div>
  )
}
