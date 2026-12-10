'use strict'
// SessionStart (startup | resume | compact): re-inject the short list of rules that matter
// and what is in flight, so nothing is lost after compaction.
const L = require('./lib')

const input = L.readInput() || {}
const source = input.source || 'startup'

const branch = L.git(['rev-parse', '--abbrev-ref', 'HEAD']) || 'unknown'
const files = L.changedFiles().filter((f) => !f.startsWith('.claude/hooks/logs/'))
const shown = files.slice(0, 25)

const lines = []
lines.push(source === 'compact' ? 'Context was compacted. Keep going with these project facts:' : 'Project reminders:')
lines.push(`- Branch: ${branch}${/^(main|master)$/.test(branch) ? ' (do not push here; use a branch and a pull request)' : ''}.`)
lines.push(`- Changed so far: ${files.length ? shown.join(', ') + (files.length > shown.length ? `, and ${files.length - shown.length} more` : '') : 'nothing yet'}.`)
lines.push('- Build from PRD.md or an explicit request; if unclear, ask. Never invent a business rule.')
lines.push('- Plan first for changes touching more than one file, and show the plan.')
lines.push('- Schema changes: edit MCCTrainingDB.sql, Entities.cs and AppDbContext.cs together, plus a manual ALTER. New error numbers 51xxx need a mapping in Services/Common.cs. Unlock rule lives in vCourseProgress and CourseProgressService.')
lines.push('- Validate on the server. Audit config, status and important-data changes. User messages are plain English.')
lines.push('- No secrets or real personal data in files. Ask before databases, deployments and emails.')
lines.push('- Before saying done: run dotnet build / npm run build, report the result, read the diff. Stop the API before dotnet build.')
if (source === 'compact') lines.push('- When compacting, keep: the requirement being built, open questions, failing builds with errors, files changed so far.')

L.context('SessionStart', lines.join('\n'))
