export interface User { userId: number; fullName: string; email: string; roles: string[] }
interface AuthResponse { accessToken: string; user: User }

let accessToken: string | null = null // kept in memory only, never in storage
let onSignedOut = () => {}
export const setSignedOutHandler = (fn: () => void) => { onSignedOut = fn }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

async function toError(res: Response) {
  const body = await res.json().catch(() => null)
  const fields = body?.errors ? Object.values(body.errors as Record<string, string[]>).flat().join(' ') : ''
  const fallback = res.status === 429 ? 'Too many attempts. Wait a minute and try again.' : `Request failed (${res.status}).`
  return new ApiError(res.status, fields || body?.title || fallback)
}

export async function signIn(email: string, password: string) {
  const auth = await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } })
  accessToken = auth.accessToken
  return auth.user
}

export async function signOut() {
  await fetch('/api/v1/auth/logout', { method: 'POST' }).catch(() => {})
  accessToken = null
}

let refreshing: Promise<User | null> | null = null

/** Exchanges the refresh cookie. Only one exchange may run at a time, across tabs too. */
export function refresh(): Promise<User | null> {
  const run = async () => {
    const res = await fetch('/api/v1/auth/refresh', { method: 'POST' })
    if (!res.ok) { accessToken = null; return null }
    const auth: AuthResponse = await res.json()
    accessToken = auth.accessToken
    return auth.user
  }
  refreshing ??= (navigator.locks ? navigator.locks.request('mcc-refresh', run) as unknown as Promise<User | null> : run())
    .finally(() => { refreshing = null })
  return refreshing
}

interface Options { method?: string; body?: unknown; keepalive?: boolean }

async function send(path: string, { method = 'GET', body, keepalive }: Options) {
  const headers: Record<string, string> = {}
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  return fetch(`/api/v1${path}`, {
    method, headers, keepalive,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  })
}

async function request(path: string, options: Options) {
  let res = await send(path, options)
  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (await refresh()) res = await send(path, options)
    else onSignedOut()
  }
  if (!res.ok) throw await toError(res)
  return res
}

export async function api<T = void>(path: string, options: Options = {}): Promise<T> {
  const text = await (await request(path, options)).text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function download(path: string, fileName: string) {
  const blob = await (await request(path, {})).blob()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = fileName
  link.click()
  URL.revokeObjectURL(link.href)
}
