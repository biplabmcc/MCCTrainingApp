# Project hooks

Wired in `.claude/settings.json`. Plain Node, no dependencies. Exit code `2` blocks and sends the message to Claude; anything else does not block. Blocked and asked actions are logged to `logs/hook-audit.log` (gitignored). Guards fail closed: if the input cannot be read, the action is blocked.

| Script | Event | Behaviour |
|---|---|---|
| `secret-scan.js` | PreToolUse `Write\|Edit\|MultiEdit` | **Blocks** `.env*`, service-account and `secrets.json` writes, private keys, API tokens, passwords in connection strings, hard-coded keys, keys in `appsettings*.json`. **Asks** for real-looking emails and for edits to `.claude/hooks` or `settings*.json`. |
| `bash-guard.js` | PreToolUse `Bash\|PowerShell` | **Blocks** force push, push to main, `--no-verify`, reading secrets, `dotnet ef`, destructive SQL, `dotnet build` while the API runs. **Asks** for `sqlcmd`, publish or deploy, email, `git reset --hard`, recursive delete outside bin/obj/dist/node_modules, new dependencies. |
| `consistency-check.js` | PostToolUse `Write\|Edit\|MultiEdit` | Reminds: SQL + Entities + DbContext move together, `HasTrigger` coverage, new 51xxx errors need a `Common.cs` mapping, unlock rule in two places, topic slugs, raw `fetch`, audit, plain-English messages. |
| `stop-gate.js` | Stop | If `api/**/*.cs` changed: `dotnet build` (to a temp folder, so a running API does not matter). If `web/**` changed: `tsc --noEmit`. Blocks finishing while either fails. Does not loop (`stop_hook_active`). |
| `session-context.js` | SessionStart | Re-injects branch, changed files and the key project rules at startup, resume and after compaction. |

`lib.js` holds the shared helpers.

## Testing a hook

```bash
export CLAUDE_PROJECT_DIR="$PWD"
echo '{"tool_input":{"command":"git push origin main"}}' | node .claude/hooks/bash-guard.js; echo $?   # 2
```

## Changing a hook

Edits to `.claude/hooks/**` and `settings.json` prompt for approval. That is deliberate: Claude should not loosen its own guards unasked.
