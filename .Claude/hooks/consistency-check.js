'use strict'
// PostToolUse on Write|Edit|MultiEdit: too late to block, so feed project-rule reminders and
// cross-file checks back to Claude. Keep it fast: file reads only, no builds.
const L = require('./lib')
const HOOK = 'consistency-check'

const input = L.readInput()
if (!input || !input.tool_input) process.exit(0) // advisory hook: never get in the way

const file = L.toRel(input.tool_input.file_path || '')
const notes = []
const API = 'api/MCCTraining.Api'
const SQL = 'database/MCCTrainingDB.sql'
const text = L.writtenText(input)

// ---- Database schema: SQL script, entities and DbContext move together ----------------
if (file === SQL || file === `${API}/Data/Entities.cs` || file === `${API}/Data/AppDbContext.cs`) {
  const touched = file.endsWith('.sql') ? 'MCCTrainingDB.sql' : file.split('/').pop()
  notes.push(
    `Schema rule: ${touched} changed. The SQL script owns the schema, so MCCTrainingDB.sql, Data/Entities.cs and Data/AppDbContext.cs must be edited together, and databases that already exist need a manual ALTER script. Say which of these are still open before finishing. Audit every change to configuration, status or important data.`
  )

  // Triggers must be declared with HasTrigger or EF saves fail.
  const sql = L.readIfExists(SQL)
  const ctx = L.readIfExists(`${API}/Data/AppDbContext.cs`)
  const triggers = [...sql.matchAll(/CREATE\s+(?:OR\s+ALTER\s+)?TRIGGER\s+(?:\[?dbo\]?\.)?\[?(\w+)\]?/gi)].map((m) => m[1])
  const missing = triggers.filter((t) => !ctx.includes(`HasTrigger("${t}")`))
  if (missing.length)
    notes.push(`Trigger check: ${missing.join(', ')} exist in the SQL script but AppDbContext.cs has no HasTrigger(...) for them. EF saves on those tables will fail.`)

  // New custom error numbers need an HTTP mapping.
  const common = L.readIfExists(`${API}/Services/Common.cs`)
  const used = [...new Set([...sql.matchAll(/\bTHROW\s+(5\d{4})\b|RAISERROR\s*\([^)]*?,\s*(5\d{4})\b/gi)].map((m) => m[1] || m[2]))]
  const unmapped = used.filter((n) => !common.includes(n))
  if (unmapped.length)
    notes.push(`Error mapping: ${unmapped.join(', ')} are raised in the SQL script but not mapped in Services/Common.cs (ErrorHandler). They would return HTTP 500. Add a mapping and a plain-English message.`)
}

// A new THROW added anywhere else (for example a vibecoding assignment script).
if (file.startsWith('database/') && file !== SQL && /\bTHROW\s+5\d{4}\b/.test(text)) {
  const common = L.readIfExists(`${API}/Services/Common.cs`)
  const un = [...new Set([...text.matchAll(/\bTHROW\s+(5\d{4})\b/g)].map((m) => m[1]))].filter((n) => !common.includes(n))
  if (un.length) notes.push(`Error mapping: ${un.join(', ')} are not mapped in Services/Common.cs.`)
}

// ---- Unlock rule appears twice ------------------------------------------------------------
if (file === `${API}/Services/Progress.cs`)
  notes.push('Unlock rule: it lives in CourseProgressService (here) and in the vCourseProgress view in MCCTrainingDB.sql, which the procedures use. If the rule changed, change both.')
if (file === SQL && /vCourseProgress/i.test(text))
  notes.push('Unlock rule: vCourseProgress changed. CourseProgressService in Services/Progress.cs must apply the same rule.')

// ---- Training index: topics and PDF folders share slugs -----------------------------------
if (file === 'web/src/lib/topics.ts')
  notes.push('Topics: slugs here must match the keys of the Topics dictionary in Controllers/ResourcesController.cs (PDF folders are hard-coded there). Check both.')
if (file === `${API}/Controllers/ResourcesController.cs`)
  notes.push('Topics: folder slugs here must match web/src/lib/topics.ts. Check both.')

// ---- Web rules --------------------------------------------------------------------------
if (/^web\/src\/.+\.(ts|tsx)$/.test(file)) {
  if (file !== 'web/src/lib/api.ts' && /\bfetch\s*\(/.test(text))
    notes.push('API rule: this file calls fetch() directly. All API calls must go through web/src/lib/api.ts, which serialises token refreshes across tabs. Use that module.')
  if (/\b(?:console\.error|alert)\s*\(|err(?:or)?\.(?:message|stack)\b[^\n]*(?:set\w*Error|toast|<)/i.test(text))
    notes.push('Message rule: users see plain English, what went wrong and how to fix it. Do not show technical errors, status codes or stack text on screen.')
}

// ---- API rules --------------------------------------------------------------------------
if (file.startsWith(`${API}/`) && file.endsWith('.cs')) {
  if (/\[(?:Http(?:Post|Put|Patch|Delete))[^\]]*\]/.test(text) && !/Audit/i.test(L.readIfExists(file)))
    notes.push('Audit rule: this controller changes data but nothing in the file mentions auditing. Every change to configuration, status or important data must be audited.')
  if (/\b(?:Password|Secret|Key)\s*=\s*"[^"]{8,}"/.test(text))
    notes.push('Secrets rule: a literal that looks like a secret was written in C#. Values that users see or rules use belong in settings or data.')
}
if (/appsettings.*\.json$/.test(file))
  notes.push('Settings rule: appsettings.json holds safe defaults only. Passwords and keys go in .NET user secrets.')

if (notes.length) {
  L.audit(HOOK, 'notes', { file, count: notes.length })
  L.context('PostToolUse', notes.map((n) => `- ${n}`).join('\n'))
}
process.exit(0)
