# Release checklist (a person runs it; Claude does not deploy)

## Before
- [ ] All pull requests for the release are reviewed and merged by a person.
- [ ] `general.md`, plus `api.md`, `database.md`, `web.md` and `security.md` where they apply, are done for the release diff.
- [ ] `dotnet build` and `npm run build` pass on the release commit.
- [ ] ALTER scripts for existing databases are listed in order, reviewed, and tested on a temporary LocalDB copy.
- [ ] Database backup taken and restore tested.
- [ ] Settings and secrets for the target are set (connection string, `Jwt:Key`, `Seed:*`, Google service account, `Resources:Folder`, `Video:*`, `Training:OpenEnrollment`). `Video:LocalFolder` is not set in production.
- [ ] `TrainingResources` PDF folders exist for every topic.
- [ ] Rollback plan written: previous build, database backup, which ALTERs are reversible.

## Deploy
- [ ] SPA is built and served by the API from `wwwroot` (same origin, so the refresh cookie works).
- [ ] HTTPS only; cookie `Secure` works.
- [ ] Steps in `api/README.md` and `web/README.md` followed.

## After
- [ ] `/health` is OK.
- [ ] Sign in as learner, evaluator and administrator.
- [ ] Play a session; progress is recorded; resume works.
- [ ] Assignment unlocks after two sessions; a submission is read-only afterwards.
- [ ] Contact and register forms work; registration needs approval.
- [ ] Audit log shows the release actions.
- [ ] Release notes sent by a person (not by Claude).
