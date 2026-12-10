import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { topics } from '../lib/topics'
import type { CourseSummary } from '../lib/types'
import { Alert, Field, formValues, useAction, useApi } from '../components/ui'
import { CourseCard, Thumbnail, cardGrid, isFinished } from '../components/course'

export function Home() {
  const { user } = useAuth()
  const steps = [
    ['1. Watch', 'Attend the recorded sessions of your course whenever it suits you. Your progress is saved.'],
    ['2. Unlock', 'Complete at least two sessions to open the course assignment.'],
    ['3. Submit', 'Answer the questions and view your score and feedback.'],
  ]
  return (
    <div className="space-y-12">
      <section className="bleed -mt-6 bg-gradient-to-r from-indigo-100 via-indigo-50 to-amber-50 py-10 sm:-mt-8 sm:py-16">
        <div className="max-w-md border border-slate-200 bg-white p-6 shadow-lg">
          <h1>Staff training, at your own pace</h1>
          <p className="mt-3">Recorded sessions and assignments for MCC employees.</p>
          <Link to={user ? '/dashboard' : '/login'} className="btn mt-5 w-full">
            {user ? 'Go to my learning' : 'Sign in to start'}
          </Link>
        </div>
      </section>
      {user && <ContinueLearning />}
      <section className="space-y-4">
        <div>
          <h2>All the skills you need in one place</h2>
          <p className="text-slate-500">Index of all training sessions: documents and recordings by topic.</p>
        </div>
        <ul className={cardGrid}>
          {topics.map(t => (
            <li key={t.slug} className="flex flex-col border border-slate-300">
              <Link to={`/training/${t.slug}/video`} tabIndex={-1} aria-hidden="true">
                <Thumbnail slug={t.slug} label={t.name} />
              </Link>
              <div className="space-y-3 p-3">
                <h3 className="font-bold">{t.name}</h3>
                <div className="grid grid-cols-2 gap-2">
                  <Link className="btn-light" to={`/training/${t.slug}/pdf`} aria-label={`${t.name} PDF`}>PDF</Link>
                  <Link className="btn-light" to={`/training/${t.slug}/video`} aria-label={`${t.name} video`}>Video</Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="bleed -mb-6 grid gap-6 bg-slate-100 py-10 sm:-mb-8 md:grid-cols-3">
        {steps.map(([title, text]) => (
          <div key={title}><h2>{title}</h2><p className="mt-2 text-sm text-slate-600">{text}</p></div>
        ))}
      </section>
    </div>
  )
}

function ContinueLearning() {
  const { data } = useApi<CourseSummary[]>('/courses')
  const current = data?.filter(c => c.started && !isFinished(c)).slice(0, 4)
  if (!current?.length) return null
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2>Continue learning</h2>
        <Link className="link text-sm" to="/dashboard">My learning</Link>
      </div>
      <div className={cardGrid}>{current.map(c => <CourseCard key={c.courseId} course={c} />)}</div>
    </section>
  )
}

export function About() {
  return (
    <div className="card mx-auto max-w-3xl space-y-4">
      <h1>About Us</h1>
      <p>MCC Training is the company's internal learning portal. It brings recorded training sessions into one place
        and keeps a record of each staff member's progress and assessment results.</p>
      <h2>How completion works</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>A session counts as completed once you have watched the required share of it. Skipping ahead does not count.</li>
        <li>Each course has one assignment, which opens after at least two completed sessions.</li>
        <li>Your answers and scores are kept for future reference.</li>
      </ul>
    </div>
  )
}

export function Contact() {
  const { user } = useAuth()
  const { busy, error, done, submit } = useAction()
  return (
    <div className="card mx-auto max-w-xl space-y-4">
      <h1>Contact Us</h1>
      <p className="text-sm text-slate-600">Questions about a course or your account? Send the training team a message.</p>
      <form key={user?.userId ?? 'guest'} className="space-y-3" onSubmit={submit(async form => {
        await api('/contact', { method: 'POST', body: formValues(form) })
        form.reset()
      }, 'Thank you. Your message has been sent.')}>
        <Field label="Name" name="fullName" required maxLength={150} defaultValue={user?.fullName} />
        <Field label="Email" name="email" type="email" required maxLength={256} defaultValue={user?.email} />
        <Field label="Subject" name="subject" required maxLength={200} />
        <label className="label">Message
          <textarea className="input" name="message" rows={5} required maxLength={4000} />
        </label>
        <Alert error={error} done={done} />
        <button className="btn w-full sm:w-auto" disabled={busy}>Send message</button>
      </form>
    </div>
  )
}

export function NotFound() {
  return <div className="py-12 text-center"><h1>Page not found</h1><Link className="link" to="/">Back to Home</Link></div>
}
