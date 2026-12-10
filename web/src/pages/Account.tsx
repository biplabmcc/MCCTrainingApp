import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Alert, AuthCard, Field, formValues, useAction } from '../components/ui'

export function Login() {
  const { user, login } = useAuth()
  const { busy, error, submit } = useAction()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  if (user) return <Navigate to={from} replace />
  return (
    <AuthCard title="Login">
      <form className="space-y-3" onSubmit={submit(form => {
        const v = formValues(form)
        return login(v.email, v.password)
      })}>
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <Alert error={error} />
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="flex justify-between text-sm">
        <Link className="link" to="/forgot-password">Forgot password?</Link>
        <Link className="link" to="/register">Register</Link>
      </p>
    </AuthCard>
  )
}

const passwordProps = { type: 'password', autoComplete: 'new-password', required: true, minLength: 10, maxLength: 128 }

export function Register() {
  const { busy, error, done, submit } = useAction()
  return (
    <AuthCard title="Register">
      <p className="text-sm text-slate-600">For MCC staff. An administrator approves each new account before first sign-in.</p>
      <form className="space-y-3" onSubmit={submit(async form => {
        const { confirm, ...body } = formValues(form)
        if (confirm !== body.password) throw new Error('The passwords do not match.')
        await api('/auth/register', { method: 'POST', body })
        form.reset()
      }, 'Request received. You can sign in once an administrator approves your account.')}>
        <Field label="Full name" name="fullName" autoComplete="name" required maxLength={150} />
        <Field label="Company email" name="email" type="email" autoComplete="email" required />
        <Field label="Password (10 characters or more)" name="password" {...passwordProps} />
        <Field label="Confirm password" name="confirm" {...passwordProps} />
        <Alert error={error} done={done} />
        <button className="btn w-full" disabled={busy}>Create account</button>
      </form>
    </AuthCard>
  )
}

export function ForgotPassword() {
  const { busy, error, done, submit } = useAction()
  return (
    <AuthCard title="Forgot password">
      <form className="space-y-3" onSubmit={submit(
        form => api('/auth/forgot-password', { method: 'POST', body: formValues(form) }),
        'If the account exists, a reset link has been emailed.')}>
        <Field label="Email" name="email" type="email" required />
        <Alert error={error} done={done} />
        <button className="btn w-full" disabled={busy}>Send reset link</button>
      </form>
    </AuthCard>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const { busy, error, done, submit } = useAction()
  return (
    <AuthCard title="Set a new password">
      <form className="space-y-3" onSubmit={submit(
        form => api('/auth/reset-password', { method: 'POST', body: { token: params.get('token') ?? '', ...formValues(form) } }),
        'Password updated. You can now sign in.')}>
        <Field label="New password" name="newPassword" {...passwordProps} />
        <Alert error={error} done={done} />
        <button className="btn w-full" disabled={busy}>Save password</button>
      </form>
      <Link className="link text-sm" to="/login">Back to login</Link>
    </AuthCard>
  )
}
