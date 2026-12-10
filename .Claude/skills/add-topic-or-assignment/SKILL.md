---
name: add-topic-or-assignment
description: Add a training topic to the home page index (PDF and Video) or seed a course's assignment with questions. Use when the user says add topic, new training category, add assignment, add questions, seed quiz, or new course content.
---

# Add a topic or an assignment

## A. New training topic
The home page lists fixed topics from `web/src/lib/topics.ts`. A course appears under a topic when its **title starts with one of the topic's prefixes** (lower-case compare).

1. `web/src/lib/topics.ts`: add `{ slug, name, prefixes: ['title prefix'] }`.
2. `api/MCCTraining.Api/Controllers/ResourcesController.cs`: add `["slug"] = ["FolderName"]` to the `Topics` dictionary. The key must equal the slug; folder names are hard-coded here and compared with the folder listing, never joined from user input.
3. PDFs are read from `{Resources:Folder}\<FolderName>\PDF`. Tell the user to create that folder and drop PDFs there (`TrainingResources/` is git-ignored).
4. Courses are created by an administrator with a title starting with the prefix.
5. Run `verify`.

## B. Assignment for a course (one per course)
Pattern: `database/vibecoding-assignment.sql` (read it first).

- One script per course, `database/<course>-assignment.sql`; run header comment shows the `sqlcmd` line.
- `SET XACT_ABORT ON`, one `BEGIN TRAN` / `COMMIT`.
- Find the course by exact title; `THROW 50000, 'Publish the course first.', 1` if missing; refuse if it already has an assignment (one assignment per course).
- Insert the assignment (`Title`, `Instructions`, `MaxAttempts`, `PassMarks`), then questions through a table variable with `No, Type, Marks, Text`.
- Question types: `SingleChoice`, `MultipleChoice`, `ShortText`, `LongText` (FR-16).
- Options in a second table variable: `QuestionNo, Sort, Correct, Text`. Choice questions need at least one correct option; single choice exactly one. Choice questions are auto-scored; text answers go to an evaluator (FR-22, FR-23).
- `PassMarks` must not exceed the total marks. Compute and state the total.
- Content is real training material, not personal data. No names, emails or customer data in questions, options or examples.
- Publishing, and running the script against any database, is the user's step. **Ask before running it.** Test on a temporary LocalDB instance.
- Later edits to a question never change historical submissions (snapshots), but to be safe do not rewrite questions of an assignment that already has submissions; add a new one or deactivate.

## Finish
Report: files changed, total marks, pass mark, how to run, and what is still the user's step.
