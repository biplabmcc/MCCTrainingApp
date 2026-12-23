import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Calendar } from '../components/calendar'
import { Noticeboard } from '../components/noticeboard'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { topics } from '../lib/topics'
import type { CourseSummary, LatestSession } from '../lib/types'
import { Alert, Field, Loading, formatDuration, formValues, useAction, useApi } from '../components/ui'
import { CourseCard, Thumbnail, cardGrid, isFinished, topicOf } from '../components/course'

const heroButton = 'inline-flex min-h-12 items-center justify-center rounded px-6 py-3 font-bold focus-visible:outline-white'

export function Home() {
  const { user, has } = useAuth()
  const isAdmin = has('Administrator')
  return (
    <div className="space-y-12 sm:space-y-16">
      <section aria-labelledby="hero-title"
        className="bleed -mt-6 bg-gradient-to-br from-indigo-900 via-indigo-800 to-indigo-600 py-12 text-white sm:-mt-8 sm:py-20">
        <div className="flex flex-col gap-8 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-2xl xl:min-w-0 xl:flex-1">
            <h1 id="hero-title" className="text-3xl text-balance sm:text-5xl">Staff training, at your own pace</h1>
            <p className="mt-4 text-lg text-indigo-100">Recorded sessions and assignments for MCC employees.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to={isAdmin ? '/admin' : user ? '/dashboard' : '/login'} className={`${heroButton} bg-white text-indigo-800 hover:bg-indigo-50`}>
                {isAdmin ? 'Go to admin' : user ? 'Go to my learning' : 'Sign in to start'}
              </Link>
              <a href="#topics" className={`${heroButton} border border-white hover:bg-white/10`}>Browse topics</a>
            </div>
          </div>
          <div className="flex flex-col items-start gap-6 md:flex-row">
            <Noticeboard />
            <Calendar />
          </div>
        </div>
      </section>
      {user ? <>{!isAdmin && <ContinueLearning />}<LatestTrainings /></> : <HowItWorks />}
      <section id="topics" aria-labelledby="topics-title" className="scroll-mt-32 space-y-6">
        <SectionHeading id="topics-title" title="All the skills you need in one place"
          intro="Index of all training sessions: documents and recordings by topic." />
        <ul className={cardGrid}>
          {topics.map(t => (
            <li key={t.slug} className={homeCard}>
              <Link to={`/training/${t.slug}/video`} tabIndex={-1} aria-hidden="true">
                <Thumbnail slug={t.slug} label={t.name} />
              </Link>
              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <h3 className="font-bold">{t.name}</h3>
                <div className="grid grid-cols-2 gap-2">
                  <Link className="btn-light !min-h-11" to={`/training/${t.slug}/pdf`} aria-label={`${t.name} PDF`}>PDF</Link>
                  <Link className="btn-light !min-h-11" to={`/training/${t.slug}/video`} aria-label={`${t.name} Video`}>Video</Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
      {user && <HowItWorks className="bleed -mb-6 bg-slate-100 py-10 sm:-mb-8" />}
    </div>
  )
}

const homeCard = 'flex flex-col overflow-hidden rounded-lg border border-slate-300 bg-white hover:shadow-lg motion-safe:transition-shadow'

function SectionHeading({ id, title, intro, children }: { id: string; title: string; intro?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 id={id} className="text-2xl">{title}</h2>
        {intro && <p className="mt-1 text-slate-600">{intro}</p>}
      </div>
      {children}
    </div>
  )
}

function HowItWorks({ className = '' }: { className?: string }) {
  const steps = [
    ['Watch', 'Attend the recorded sessions of your course whenever it suits you. Your progress is saved.'],
    ['Unlock', 'Complete at least two sessions to open the course assignment.'],
    ['Submit', 'Answer the questions and view your score and feedback.'],
  ]
  return (
    <section aria-labelledby="how-title" className={`space-y-6 ${className}`}>
      <SectionHeading id="how-title" title="How it works" />
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map(([title, text], i) => (
          <li key={title} className="rounded-lg border border-slate-300 bg-white p-5">
            <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-indigo-600 font-bold text-white">
              {i + 1}
            </span>
            <h3 className="mt-3 text-lg font-bold">{title}</h3>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function ContinueLearning() {
  const { data, error } = useApi<CourseSummary[]>('/courses')
  const current = data?.filter(c => c.started && !isFinished(c)).slice(0, 4)
  if (current && !current.length) return null
  return (
    <section aria-labelledby="continue-title" className="space-y-6">
      <SectionHeading id="continue-title" title="Continue learning">
        <Link className="link text-sm" to="/dashboard">My learning</Link>
      </SectionHeading>
      {!current ? <Loading error={error} />
        : <div className={cardGrid}>{current.map(c => <CourseCard key={c.courseId} course={c} />)}</div>}
    </section>
  )
}

function LatestTrainings() {
  const { data, error } = useApi<LatestSession[]>('/sessions/latest')
  if (data && !data.length) return null
  return (
    <section aria-labelledby="latest-title" className="space-y-6">
      <SectionHeading id="latest-title" title="Latest trainings" />
      {!data ? <Loading error={error} /> : (
        <ul className={cardGrid}>
          {data.map(s => {
            const topic = topicOf(s.courseTitle)
            return (
              <li key={s.sessionId} className="flex">
                <Link to={`/courses/${s.courseId}/sessions/${s.sessionId}`} className={`group w-full ${homeCard}`}>
                  <Thumbnail slug={topic?.slug} label={topic?.name ?? 'MCC'} />
                  <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                    <h3 className="font-bold group-hover:text-indigo-700">{s.title}</h3>
                    <p className="text-xs text-slate-600">{s.courseTitle} · {formatDuration(s.durationSeconds)}</p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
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
