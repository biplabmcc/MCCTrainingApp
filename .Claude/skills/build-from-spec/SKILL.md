---
name: build-from-spec
description: Build a feature from PRD.md or an explicit request - read the requirement, plan, implement across SQL, API and web, then verify. Use when the user says build, implement, add feature, FR-xx, or points at a requirement. Asks instead of guessing when the PRD is unclear or silent.
---

# Build from spec

Arguments: a requirement ID (for example `FR-14`) or a plain-language request.

## 1. Read the requirement
- Open the matching file in `.claude/Specs/features/` (index: `.claude/Specs/README.md`), plus `open-questions.md` and `acceptance.md`. A spec never adds a rule; its "Open questions" go to the user.
- Open `PRD.md` and find the FR-xx rows and any section that bears on it (users and roles, key flows, out of scope).
- Later requests added public Home / About / Contact / Register pages and open enrolment. The PRD does not describe them; the user's request is the source for those. `CLAUDE.md` "Architecture" says how they work.
- Write the requirement back in two or three sentences with acceptance points.

## 2. Ask, never invent
If the PRD is unclear or silent on a business rule (limits, who may do what, what a message says, what counts as done), **ask the user**. Do not pick a number or a rule. Put configurable values in settings or data.

## 3. Plan (required when more than one file changes)
Show the plan before editing. List per layer:
- **Database** (`database/MCCTrainingDB.sql`, plus a manual `ALTER`) → use the `db-schema-change` skill.
- **API** (controller, DTO, service, error mapping, audit) → use `add-api-endpoint`.
- **Web** (page, route, types, api.ts call) → use `add-web-page`.
- Rules that exist in two places (unlock rule, topic slugs).
- What you will verify and how.

## 4. Build in this order
SQL and entities → API with server-side validation and audit → web screen → plain-English messages. Keep each step compiling. Stop the API before `dotnet build`.

## 5. Verify
Run the `verify` skill. Report its result as it is, including what was not checked. Update `PRD.md` only if the user asks; note that `MCC_Training_App_PRD.docx` does not sync.

## Never
- Add a business rule the requirement does not state.
- Trust the screen: every rule must also hold on the server.
- Delete a record that a submission references.
