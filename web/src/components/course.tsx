import { Link } from 'react-router-dom'
import { topics } from '../lib/topics'
import type { CourseSummary } from '../lib/types'

const tones = [
  'from-indigo-800 to-fuchsia-600', 'from-red-800 to-orange-500', 'from-sky-800 to-cyan-500', 'from-emerald-800 to-teal-500',
  'from-blue-900 to-sky-500', 'from-pink-800 to-rose-500', 'from-violet-900 to-indigo-500', 'from-amber-700 to-yellow-500',
]

export const topicOf = (title: string) => topics.find(t => t.prefixes.some(p => title.toLowerCase().startsWith(p)))

/** Generated cover art; courses have no uploaded images. */
export function Thumbnail({ slug, label }: { slug?: string; label: string }) {
  const tone = tones[topics.findIndex(t => t.slug === slug)] ?? 'from-slate-800 to-slate-500'
  return (
    <div aria-hidden="true" className={`grid aspect-video w-full place-items-center bg-gradient-to-br ${tone} p-4 text-center text-2xl font-black text-white`}>
      {label}
    </div>
  )
}

export const percentDone = (c: CourseSummary) =>
  c.totalSessions ? Math.round((c.completedSessions / c.totalSessions) * 100) : 0

export function Progress({ course }: { course: CourseSummary }) {
  return (
    <div>
      <div className="h-1 bg-slate-200"><div className="h-1 bg-indigo-600" style={{ width: `${percentDone(course)}%` }} /></div>
      <p className="mt-1 text-xs text-slate-500">
        {percentDone(course)}% complete · {course.completedSessions} of {course.totalSessions} sessions</p>
    </div>
  )
}

export const isFinished = (c: CourseSummary) => c.assignmentStatus === 'Submitted' || c.assignmentStatus === 'Evaluated'

export function CourseCard({ course }: { course: CourseSummary }) {
  const topic = topicOf(course.title)
  return (
    <Link to={`/courses/${course.courseId}`} className="group flex flex-col gap-2">
      <div className="border border-slate-300 group-hover:brightness-90">
        <Thumbnail slug={topic?.slug} label={topic?.name ?? 'MCC'} />
      </div>
      <h3 className="line-clamp-2 font-bold group-hover:text-indigo-700">{course.title}</h3>
      <p className="line-clamp-2 flex-1 text-xs text-slate-500">{course.description}</p>
      {course.started
        ? <Progress course={course} />
        : <p className="text-xs text-slate-500">{course.totalSessions} sessions</p>}
      {isFinished(course) && <p className="text-xs font-bold text-green-700">✓ Completed</p>}
    </Link>
  )
}

export const cardGrid = 'grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-4'
