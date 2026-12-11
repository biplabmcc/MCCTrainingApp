import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../lib/api'

/** Loads a GET endpoint; call reload() after a change. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!path) return
    let live = true
    api<T>(path)
      .then(data => live && setState({ path, data }))
      .catch((e: Error) => live && setState({ path, error: e.message }))
    return () => { live = false }
  }, [path, version])
  const current = state.path === path ? state : undefined // never show another page's data
  return { data: current?.data, error: current?.error, reload: useCallback(() => setVersion(v => v + 1), []) }
}

/** Runs an action, exposing busy and error state for buttons and forms. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const run = async (action: () => Promise<unknown>, success = '') => {
    setBusy(true); setError(''); setDone('')
    try { await action(); setDone(success); return true }
    catch (e) { setError((e as Error).message); return false }
    finally { setBusy(false) }
  }
  const submit = (action: (form: HTMLFormElement) => Promise<unknown>, success = '') => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    void run(() => action(form), success)
  }
  return { busy, error, done, run, submit }
}

export function Alert({ error, done }: { error?: string; done?: string }) {
  if (error) return <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
  if (done) return <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{done}</p>
  return null
}

export function Loading({ error }: { error?: string }) {
  return error ? <Alert error={error} /> : <p role="status" className="py-8 text-center text-slate-500">Loading…</p>
}

export function Badge({ value }: { value: string }) {
  const tone = /Completed|Evaluated|Published|Active/.test(value) ? 'bg-green-100 text-green-800'
    : /Progress|Submitted|Draft|Unlocked|Pending/.test(value) ? 'bg-amber-100 text-amber-800'
    : 'bg-slate-200 text-slate-700'
  const text = value.replace(/([a-z])([A-Z])/g, '$1 $2')
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{text}</span>
}

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string }
export function Field({ label, ...props }: FieldProps) {
  return <label className="label">{label}<input className="input" {...props} /></label>
}

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return <div className="mx-auto max-w-md"><div className="card space-y-4"><h1>{title}</h1>{children}</div></div>
}

export const formValues = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as Record<string, string>
export const formatDate = (value?: string | null) => value ? new Date(value).toLocaleString() : '—'
/** A date such as 2026-01-31, shown as that same day in every time zone. */
export const formatEventDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString()
export const formatDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
