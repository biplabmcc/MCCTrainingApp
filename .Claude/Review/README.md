# Review library

Checklists and a report template for reviewing changes to the MCC Training App. They are derived from `CLAUDE.md` and `PRD.md`; if those change, update these.

| File | Use for | Used by |
|---|---|---|
| `checklists/general.md` | Every change, before a PR | `code-reviewer` agent, `verify` skill |
| `checklists/api.md` | `api/MCCTraining.Api` changes | `code-reviewer` |
| `checklists/database.md` | SQL script, entities, DbContext, procedures | `db-schema-reviewer` |
| `checklists/web.md` | `web/src` screens and components | `ui-reviewer` |
| `checklists/security.md` | Auth, video, submissions, public forms, secrets | `security-auditor` |
| `checklists/release.md` | Before a deployment (a person runs it) | the user |
| `templates/review-report.md` | Shape of a saved review | all reviewers |
| `reports/` | Saved reviews, one file per review | the user |

## How to review
1. Pick the checklists that match `git diff HEAD --stat` (`api/` → api, `database/` → database, `web/` → web; always general; security when it applies).
2. Ask the matching agent, or go through the list by hand. Reviewers read only; builds are reported by the main session (`verify` skill).
3. Save the result in `reports/<yyyy-mm-dd>-<topic>.md` using the template when it is worth keeping (a release, a security-relevant change). Reports must not contain secrets or real personal data.
4. Needs changes → fix → review again. A person approves and merges; the author never approves their own work.
