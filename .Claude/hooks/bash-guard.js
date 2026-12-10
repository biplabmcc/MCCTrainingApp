'use strict'
// PreToolUse on Bash (and PowerShell): block what must never happen, ask before shared systems.
const L = require('./lib')
const HOOK = 'bash-guard'

const input = L.readInput()
if (!input || !input.tool_input || typeof input.tool_input.command !== 'string') L.failClosed(HOOK)

const cmd = input.tool_input.command
const flat = cmd.replace(/\s+/g, ' ')
const has = (re) => re.test(flat)

// ---- Hard blocks -----------------------------------------------------------
if (has(/\bgit\s+(?:-\S+\s+)*push\b[^|;&]*(?:--force\b|--force-with-lease|\s-f\b|\s\+\S)/i))
  L.block(HOOK, 'Force push is blocked. Rewriting shared history cannot be undone. Ask the user to do it themselves if it is really needed.')

if (has(/\bgit\s+(?:-\S+\s+)*push\b/i)) {
  const onMain = /^(main|master)$/.test(L.git(['rev-parse', '--abbrev-ref', 'HEAD']))
  const namesMain = has(/\bgit\s+(?:-\S+\s+)*push\b[^|;&]*(?:\s|:)(?:main|master)\b/i)
  if (namesMain || (onMain && !has(/\bgit\s+(?:-\S+\s+)*push\b[^|;&]*\s\S+:\S+/i)))
    L.block(HOOK, 'Pushing to main is blocked. Work on a branch and open a pull request; a person merges it.')
}

if (has(/\bgit\s+(?:-\S+\s+)*(?:commit|push|merge|rebase|am|cherry-pick)\b[^|;&]*--no-(?:verify|gpg-sign)\b/i) || has(/\bgit\s+commit\b[^|;&]*\s-n\b/i))
  L.block(HOOK, 'Skipping hooks or signing (--no-verify / --no-gpg-sign) is blocked. Fix the underlying problem instead.')

// Reading secrets.
const secretPath = /(?:^|[\s"'\/\\=])(?:\.env(?!\.example)[\w.-]*|secrets\.json|[\w.-]*service-account[\w.-]*\.json|[\w.-]*\.pfx|id_rsa[\w.-]*)(?:$|[\s"';|&)])/i
const reader = /\b(?:cat|type|more|less|head|tail|grep|rg|sed|awk|cp|copy|mv|move|scp|curl|Get-Content|gc|Select-String|sls|Copy-Item|cpi|Out-String|Import-Clixml)\b/i
if ((has(reader) && has(secretPath)) || has(/\bdotnet\s+user-secrets\s+(?:list|remove|clear)\b/i) || has(/\b(?:printenv|env|Get-ChildItem\s+env:|gci\s+env:|dir\s+env:|set)\s*(?:\||$)/i) && has(/(?:key|secret|password|token)/i))
  L.block(HOOK, 'Reading secrets (.env files, secrets.json, service-account keys, user-secrets, environment dumps) is blocked. Ask the user to check the value themselves; never print it into this session.')

// This project has no EF migrations: the SQL script owns the schema.
if (has(/\bdotnet\s+ef\b/i))
  L.block(HOOK, 'This project has no EF migrations. Edit database/MCCTrainingDB.sql, Data/Entities.cs and Data/AppDbContext.cs together, and write a manual ALTER for existing databases.')

// Destructive SQL, wherever it runs.
if (has(/\b(?:DROP\s+(?:DATABASE|TABLE|SCHEMA)|TRUNCATE\s+TABLE|DELETE\s+FROM\s+\S+\s*(?:;|"|'|$))/i) && has(/\b(?:sqlcmd|Invoke-Sqlcmd|osql|bcp|mssql)\b/i)) {
  const localDbTemp = has(/\(localdb\)\\/i) && !has(/MCCTrainingDB\b/i)
  if (!localDbTemp)
    L.block(HOOK, 'Destructive SQL (DROP / TRUNCATE / DELETE without WHERE) is blocked. Use a temporary LocalDB instance for throwaway data, never the shared or local MCCTrainingDB. Records referenced by submissions are deactivated or archived, never deleted.')
}

// The running API locks its build output (CLAUDE.md).
if (has(/\bdotnet\s+(?:build|publish|test)\b/i) && !has(/\s-(?:o|-output)\b/i)) {
  const r = L.run('tasklist', ['/FI', 'IMAGENAME eq MCCTraining.Api.exe', '/NH'])
  if (r.status === 0 && /MCCTraining\.Api\.exe/i.test(r.stdout))
    L.block(HOOK, 'The API (MCCTraining.Api.exe) is running and locks its build output. Stop it first, then run the build again.', 'dotnet build while API running')
}

// ---- Ask before shared or irreversible systems ------------------------------
if (has(/\b(?:sqlcmd|Invoke-Sqlcmd|osql)\b/i)) {
  const server = flat.match(/(?:-S|-ServerInstance)\s+"?([^\s"]+)/i)
  const local = server && /^(?:\.|localhost|127\.0\.0\.1|\(local\)|\(localdb\)\\[\w.-]+)(?:[\\,:\w]*)$/i.test(server[1])
  L.ask(HOOK, local ? 'This runs SQL against a local database. Confirm that this is the right database and that the change is wanted.' : 'This runs SQL against a database that may be shared. Confirm the server and the script before it runs.')
}
if (has(/(?:publish-[\w-]+\.ps1|\bnpm\s+publish\b|\bdotnet\s+publish\b|\bdocker\s+push\b|\bkubectl\b|\baz\s+(?:webapp|deployment|sql)\b|\bscp\b|\brsync\b|\bwebdeploy\b|\bmsdeploy\b)/i))
  L.ask(HOOK, 'This publishes or deploys something to another system. Confirm the target before it runs.')
if (has(/\b(?:Send-MailMessage|sendmail|mailx?|swaks)\b/i) || has(/\bcurl\b[^|;&]*(?:smtp|\/api\/v1\/contact)/i))
  L.ask(HOOK, 'This sends an email. Emails go to real people and cannot be recalled. Confirm the recipient and text.')
if (has(/\bgit\s+(?:-\S+\s+)*(?:reset\s+--hard|clean\s+-\S*f|checkout\s+(?:--\s+)?\.|restore\s+\.|branch\s+-D|stash\s+(?:drop|clear))\b/i))
  L.ask(HOOK, 'This throws away uncommitted work and cannot be undone. Confirm.')
if (has(/\b(?:rm\s+-\S*[rR]\S*|rmdir\s+\/s|rd\s+\/s|Remove-Item\b[^|;&]*-Recurse|ri\b[^|;&]*-Recurse|del\s+\/[sq])/i)) {
  const safe = /(?:^|[\s"'\/\\])(?:bin|obj|dist|publish|node_modules|\.vite)(?:$|[\s"'\/\\;|&])/i
  const dangerous = has(/(?:\s|["'])(?:\/|~|\*|\.|\.\.|[A-Za-z]:\\?|\$HOME|\$env:\w+)(?:["']|\s|$)/) || has(/\bTrainingResources\b|\.git\b|database[\\/]|\bsrc\b/i)
  if (!safe.test(flat) || dangerous)
    L.ask(HOOK, 'This deletes files recursively. Confirm the path is right; only bin, obj, dist, publish and node_modules are safe to delete without asking.')
}
if (has(/\bnpm\s+(?:install|i|add)\s+(?!-D\b)[^|;&]*\S/i) && !has(/\bnpm\s+(?:install|i|ci)\s*(?:$|;|&|\|)/i))
  L.ask(HOOK, 'This adds a new package dependency to the project. Confirm the package is wanted and trusted.')
if (has(/\bdotnet\s+add\s+(?:\S+\s+)?package\b/i))
  L.ask(HOOK, 'This adds a new NuGet dependency to the API. Confirm the package is wanted and trusted.')

process.exit(0)
