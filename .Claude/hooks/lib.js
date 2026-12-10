'use strict'
// Shared helpers for the project hooks. Exit code 2 = block (stderr goes to Claude);
// any other non-zero code does NOT block.
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const logDir = path.join(projectDir, '.claude', 'hooks', 'logs')

function readInput() {
  try {
    const raw = fs.readFileSync(0, 'utf8')
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function audit(hook, action, detail) {
  try {
    fs.mkdirSync(logDir, { recursive: true })
    const line = JSON.stringify({ at: new Date().toISOString(), hook, action, detail }) + '\n'
    fs.appendFileSync(path.join(logDir, 'hook-audit.log'), line)
  } catch {
    /* logging must never break a hook */
  }
}

/** Block the tool call. The message goes back to Claude, so say what to do instead. */
function block(hook, message, detail) {
  audit(hook, 'blocked', detail || message)
  process.stderr.write(message + '\n')
  process.exit(2)
}

/** Let the user decide (PreToolUse only). */
function ask(hook, reason, detail) {
  audit(hook, 'ask', detail || reason)
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: reason,
      },
    })
  )
  process.exit(0)
}

/** Feed a note back to Claude after a tool ran (PostToolUse / SessionStart). */
function context(eventName, text) {
  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: eventName, additionalContext: text } })
  )
  process.exit(0)
}

/** Guards fail closed: if the input cannot be read, the action is blocked. */
function failClosed(hook) {
  block(hook, `${hook}: the hook could not read its input, so the action was blocked. Tell the user.`)
}

function toRel(p) {
  if (!p) return ''
  const abs = path.isAbsolute(p) ? p : path.join(projectDir, p)
  return path.relative(projectDir, abs).replace(/\\/g, '/')
}

/** All text a Write / Edit / MultiEdit call puts into the file. */
function writtenText(input) {
  const ti = (input && input.tool_input) || {}
  const parts = []
  if (typeof ti.content === 'string') parts.push(ti.content)
  if (typeof ti.new_string === 'string') parts.push(ti.new_string)
  if (Array.isArray(ti.edits)) for (const e of ti.edits) if (e && typeof e.new_string === 'string') parts.push(e.new_string)
  return parts.join('\n')
}

function run(cmd, args, opts) {
  return spawnSync(cmd, args, { cwd: projectDir, encoding: 'utf8', shell: false, ...opts })
}

function git(args) {
  const r = run('git', args)
  return r.status === 0 ? r.stdout.trim() : ''
}

/** Files changed against HEAD plus untracked files, relative to the project. */
function changedFiles() {
  const out = new Set()
  for (const args of [['diff', '--name-only', 'HEAD'], ['diff', '--name-only', '--cached'], ['ls-files', '--others', '--exclude-standard']]) {
    for (const f of git(args).split('\n')) if (f.trim()) out.add(f.trim().replace(/\\/g, '/'))
  }
  return [...out]
}

function readIfExists(rel) {
  try {
    return fs.readFileSync(path.join(projectDir, rel), 'utf8')
  } catch {
    return ''
  }
}

module.exports = { projectDir, readInput, audit, block, ask, context, failClosed, toRel, writtenText, run, git, changedFiles, readIfExists }
