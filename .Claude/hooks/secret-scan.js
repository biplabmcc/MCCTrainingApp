'use strict'
// PreToolUse on Write|Edit|MultiEdit: keep secrets and real personal data out of files.
const L = require('./lib')
const HOOK = 'secret-scan'

const input = L.readInput()
if (!input || !input.tool_input) L.failClosed(HOOK)

const file = L.toRel(input.tool_input.file_path || '')
const base = file.split('/').pop().toLowerCase()
const text = L.writtenText(input)

// 1. Files that must never be written by Claude.
if (/^\.env/.test(base) && base !== '.env.example')
  L.block(HOOK, `Do not write ${file}. Secrets belong in .NET user secrets or the host's environment, never in a file Claude edits. Use .env.example with placeholders if a template is needed.`)
if (/service-account.*\.json$/.test(base) || base === 'secrets.json')
  L.block(HOOK, `Do not write ${file}. Credential files are created by the user, never by Claude.`)

// 2. Changing the hooks or permissions themselves is the user's call.
if (/^\.claude\/(hooks\/|settings(\.local)?\.json)/.test(file) && !/\/logs\//.test(file))
  L.ask(HOOK, `This edits ${file}, which controls what Claude is allowed to do. Approve only if you asked for it.`)

// 3. Secret patterns in the content being written.
const placeholder = /(example|your[-_ ]|changeme|change[-_]me|placeholder|<[^>]+>|\$\{|\{\{|\*{3,}|x{4,}|dummy|sample|localdb)/i
const rules = [
  { name: 'private key', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/ },
  { name: 'Google service account', re: /"type"\s*:\s*"service_account"/ },
  { name: 'cloud or API token', re: /\b(?:AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|xox[abprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35})\b/ },
  { name: 'password in a connection string', re: /(?:^|[;"'\s])(?:Password|Pwd)\s*=\s*([^;"'\s]+)/i, value: 1 },
  { name: 'hard-coded secret value', re: /["']?(?:Jwt[:.]?Key|SigningKey|ClientSecret|ApiKey|Api_Key|Secret|Password|Passwd|AccessToken|RefreshToken)["']?\s*[:=]\s*["']([A-Za-z0-9+\/=_\-!@#$%^&*]{12,})["']/i, value: 1 },
]
for (const r of rules) {
  const re = new RegExp(r.re.source, r.re.flags + 'g')
  let m
  while ((m = re.exec(text))) {
    const val = r.value ? m[r.value] : m[0]
    if (r.value && placeholder.test(val)) continue
    L.block(HOOK, `Blocked: ${file} would contain a ${r.name}. Keep it out of files: use .NET user secrets (ConnectionStrings:Default, Jwt:Key, Seed:*) or an environment variable and leave only a safe default or empty value in code.`, `${r.name} in ${file}`)
  }
}

// 4. appsettings.json must stay free of passwords and keys (CLAUDE.md).
if (/appsettings(\.[\w-]+)?\.json$/i.test(base) && /"(?:Key|Password|Secret)"\s*:\s*"[^"]+"/i.test(text))
  L.block(HOOK, `${file} must stay free of passwords and keys. Leave the value empty and set it in .NET user secrets.`)

// 5. Real-looking personal data: ask rather than block, there are legitimate uses.
const mailRe = /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}\b/g
const fake = /@(example\.(com|org|net)|test\.|localhost|domain\.|company\.|mcc\.local|users\.noreply\.github\.com|anthropic\.com|nuget\.org|[a-z0-9-]*\.invalid)/i
const isLibFile = /(^|\/)(package-lock\.json|.*\.lock|.*\.csproj)$/.test(file) || file.startsWith('docs/')
const emails = (text.match(mailRe) || []).filter((e) => !fake.test(e) && !/^[^@]*@\d/.test(e))
if (emails.length && !isLibFile)
  L.ask(HOOK, `This file would contain what looks like a real email address (${[...new Set(emails)].slice(0, 3).join(', ')}). Project rule: no real personal data in code, seed data or prompts. Approve only if it is a company address meant to be there.`)

process.exit(0)
