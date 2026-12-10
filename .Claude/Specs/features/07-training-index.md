# 07 Training index

Status: **Not in PRD.** Added by later user requests; source is `CLAUDE.md`. Code present.

## Behaviour
- The home page lists fixed topics from `web/src/lib/topics.ts`, each with **PDF** and **Video**. Current slugs: `dotnet`, `oracle`, `frontend`, `backend`, `salesforce`, `vibecoding`, `agenticai`, `softskills`.
- **Video:** a course appears under a topic when its **title starts with one of the topic's prefixes** (case-insensitive). Routes `training/:slug/video`.
- **PDF:** read from `{Resources:Folder}\<topic folder>\PDF` through `GET /resources/{topic}/pdf` and `/resources/{topic}/pdf/{name}` (signed-in users only). Folder names are hard-coded in `ResourcesController` under the same slugs. The file name is compared with the folder listing and never joined into a path.
- **My Training** (`dashboard`) shows only courses the learner has started, marked **Completed** once the assignment is submitted.
- A course whose title matches no prefix does not appear under any topic.

## Where it lives
Web: `lib/topics.ts`, `pages/Training.tsx`, `pages/Courses.tsx`. API: `Controllers/ResourcesController.cs`, `appsettings.json` (`Resources:Folder`). Skill: `add-topic-or-assignment`.

## Lives in two places
Topic **slugs** in `topics.ts` and the `Topics` dictionary in `ResourcesController`. Change both. Folders under `TrainingResources/` are git-ignored; they are created on the server by a person.

## Acceptance
- Each topic's PDF list shows only files in its own folder; a name with `..` or a path returns not found.
- A course titled "Vibe Coding Training" shows under Vibe Coding; a course titled "Coding" does not.
- Signed-out users cannot list or download PDFs.

## Open questions
- Is prefix-in-title the permanent rule, or should a course have a topic field? Changing it is a data-model decision for the user.
- Who maintains the PDFs and how are they backed up? They are outside source control.
