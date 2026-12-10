---
name: db-schema-change
description: Change the database schema safely - tables, columns, views, stored procedures, triggers or custom error numbers. Use when the user says add a column, new table, change a procedure, alter schema, update the SQL script, or a feature needs stored data. Keeps MCCTrainingDB.sql, Entities.cs and AppDbContext.cs in step and writes the ALTER for existing databases.
---

# Database schema change

There are **no EF migrations** (`dotnet ef` is blocked). The SQL script owns the schema.

## Edit these together
1. `database/MCCTrainingDB.sql` - the new-database script. It refuses to run if tables already exist, so it never updates an existing database.
2. `api/MCCTraining.Api/Data/Entities.cs` - the entity class, matching column names, types, lengths and nullability.
3. `api/MCCTraining.Api/Data/AppDbContext.cs` - mapping, keys, relations, indexes.
4. **A manual ALTER script** for databases that already exist (see below). Offer it to the user; do not run it.

## Rules
- **Triggers.** Submitted answers are read-only through triggers (`trg_Submissions_Protect`, `trg_SubmissionAnswers_Protect`, `trg_SubmissionAnswerOptions_Protect`). A table with a trigger must be declared `ToTable("X", t => t.HasTrigger("trg_X"))` in `AppDbContext`, or EF saves fail.
- **Procedures own critical rules.** `usp_StartAttempt` (publication, enrolment, unlock rule, attempt limit) and `usp_SubmitAssignment` (required answers, snapshots, auto-scoring, submit in one transaction). Change the procedure, not just the API.
- **Unlock rule** is in `vCourseProgress` (used by the procedures) and in `CourseProgressService` (`Services/Progress.cs`). Change both.
- **Error numbers.** Custom errors are 51001-51023 (`THROW 51xxx, 'plain-English message', 1`). Pick the next free number, then add a mapping in `ErrorHandler` in `Services/Common.cs`, or it returns HTTP 500. Messages are what users see: what went wrong and how to fix it.
- **No deletes.** Records referenced by submissions are deactivated (`IsActive`) or archived, never deleted. Snapshot question and option text in submissions; later edits never change history (FR-20, FR-21).
- **Audit.** Changes to configuration, status or important data write an `AuditLogs` row.
- **Values users or rules use** go in a settings/config table or `appsettings.json`, with a safe default in code.
- No real personal data in seed data.

## ALTER script template
Save as `database/alter-<yyyy-mm-dd>-<topic>.sql` (idempotent, one transaction):

```sql
SET XACT_ABORT ON; SET NOCOUNT ON;
BEGIN TRAN;
IF COL_LENGTH('dbo.Courses', 'NewColumn') IS NULL
    ALTER TABLE dbo.Courses ADD NewColumn NVARCHAR(200) NULL;
-- backfill, then tighten NOT NULL / add constraints in a later statement
COMMIT;
```

Mention: run with `sqlcmd -S <server> -E -I -b -d MCCTrainingDB -i <file>`; take a backup first; test on a temporary LocalDB instance, not the local `MCCTrainingDB`. **Ask the user before running anything against a database.**

## Finish
Update the two other files, then run the `verify` skill. In the summary, list which of the four items are done and which are open.
