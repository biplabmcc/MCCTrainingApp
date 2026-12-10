# Database review checklist (`database/`, `Data/`)

## Consistency
- [ ] `MCCTrainingDB.sql`, `Data/Entities.cs` and `Data/AppDbContext.cs` agree on names, types, lengths, precision, nullability, defaults, keys, relations and indexes.
- [ ] Every table with a trigger has `HasTrigger("<name>")` in `AppDbContext`.
- [ ] No EF migration was added (`dotnet ef` is not used here).

## Existing databases
- [ ] A manual ALTER script exists (`database/alter-<date>-<topic>.sql`).
- [ ] It is idempotent (`COL_LENGTH`, `IF NOT EXISTS`), in one transaction, backfills before adding NOT NULL or constraints.
- [ ] No destructive statement (DROP, TRUNCATE, DELETE without WHERE).
- [ ] A backup is mentioned in the instructions; it was tested on a temporary LocalDB instance.
- [ ] Nobody ran it against a shared database without the user's approval.

## Rules inside SQL
- [ ] `usp_StartAttempt` still enforces publication, enrolment, unlock rule and attempt limit.
- [ ] `usp_SubmitAssignment` still validates required answers, snapshots question and option text, auto-scores choice questions and submits in one transaction.
- [ ] Submitted answers stay read-only; evaluation columns can still change.
- [ ] Unlock rule is the same in `vCourseProgress` and `CourseProgressService`; the minimum is never below 2.
- [ ] Custom errors are 51xxx, unique, plain English, mapped in `Common.cs`.

## Data safety
- [ ] No cascade delete reaches submissions; records referenced by submissions are deactivated or archived.
- [ ] Later edits to questions never change historical records (snapshots).
- [ ] Seed data has no real personal data; passwords come from `Seed:*` user secrets.
- [ ] Indexes exist for new foreign keys and common filters (course, user, status, date).
- [ ] The new-database script still runs on an empty database and refuses to run when tables exist.

## Assignment seed scripts
- [ ] One assignment per course; refuses to run twice.
- [ ] Single choice has exactly one correct option; multiple choice at least two correct.
- [ ] `PassMarks` does not exceed total marks.
- [ ] Questions come from the course material; no personal or customer data.
