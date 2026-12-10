'use strict'
// Stop hook: build what changed and refuse to finish while the build fails.
// Builds to a temp folder so a running API (which locks bin) does not matter.
const fs = require('fs')
const os = require('os')
const path = require('path')
const L = require('./lib')
const HOOK = 'stop-gate'

const input = L.readInput()
// Already continuing because of this hook: do not loop forever.
if (!input || input.stop_hook_active) process.exit(0)

const files = L.changedFiles().filter((f) => !f.startsWith('.claude/'))
const apiChanged = files.some((f) => f.startsWith('api/') && /\.(cs|csproj)$/.test(f))
const webChanged = files.some((f) => f.startsWith('web/') && /\.(ts|tsx|css|json|html)$/.test(f) && !f.includes('package-lock'))
if (!apiChanged && !webChanged) process.exit(0)

const failures = []
const tail = (s) => s.split('\n').filter((l) => /error|warn.*CS|TS\d+|Build FAILED/i.test(l)).slice(0, 15).join('\n') || s.split('\n').slice(-15).join('\n')

if (apiChanged) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'mcc-api-build-'))
  const r = L.run('dotnet', ['build', path.join('api', 'MCCTraining.Api'), '--nologo', '-v', 'q', '-o', out], { timeout: 170000 })
  try { fs.rmSync(out, { recursive: true, force: true }) } catch { /* ignore */ }
  if (r.error || r.status !== 0)
    failures.push(`API build failed (dotnet build):\n${r.error ? String(r.error.message) : tail((r.stdout || '') + (r.stderr || ''))}`)
}

if (webChanged) {
  if (!fs.existsSync(path.join(L.projectDir, 'web', 'node_modules'))) {
    failures.push('Web check skipped because web/node_modules is missing. Run npm install in web, then npm run build.')
  } else {
    const r = L.run('npx', ['tsc', '--noEmit'], { cwd: path.join(L.projectDir, 'web'), shell: true, timeout: 170000 })
    if (r.error || r.status !== 0)
      failures.push(`Web type-check failed (tsc --noEmit):\n${r.error ? String(r.error.message) : tail((r.stdout || '') + (r.stderr || ''))}`)
  }
}

if (failures.length) {
  L.audit(HOOK, 'blocked', { files: files.length, failures: failures.length })
  process.stderr.write(
    `Do not finish yet. ${failures.join('\n\n')}\n\nFix these, then run the full build (dotnet build / npm run build) and report the result.\n`
  )
  process.exit(2)
}
process.exit(0)
