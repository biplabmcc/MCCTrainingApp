---
name: add-api-endpoint
description: Add or change an ASP.NET Core API endpoint in api/MCCTraining.Api - controller action, DTO, validation, authorization, audit, error handling. Use when the user says add endpoint, new API, controller, route, DTO, or a feature needs the server to do something.
---

# Add an API endpoint

Project: ASP.NET Core Web API, .NET 10, primary-constructor controllers in `api/MCCTraining.Api/Controllers/`. Routes start `api/v1/`.

## Follow the existing shape
```csharp
[ApiController, Route("api/v1/admin"), Authorize(Roles = RoleNames.Admin)]
public class XController(AppDbContext db, AuditService audit) : ControllerBase
```
Look at `AdminContentController.cs` before writing: `Find<T>`, `SaveNew`, `SaveChange` and `Apply` are the patterns to copy.

## Checklist
1. **Authorization on every endpoint** (FR-02). `[Authorize]` at least; `Roles = RoleNames.Admin` or evaluator where needed. Public endpoints (`Contact`, `Register`, `Login`) are the exception and need rate/size limits and no data leaks.
2. **Ownership.** A learner may only read or write their own records. Take the user from `User.UserId()`, never from the request body.
3. **DTO** in `Dtos.cs` as a `record` with data annotations (`[Required]`, `[StringLength]`, `[EmailAddress]`). Never bind entities directly.
4. **Server validation** of every rule that matters (status transitions, lengths, enrolment, unlock rule, attempt limit). The screen only helps the user. Business rules that must hold under concurrency belong in a stored procedure or transaction.
5. **Errors.** `throw new ApiException(status, "Plain English: what went wrong and how to fix it.")`; `ApiException.NotFound("Course")` for 404. No technical text, ids or stack traces in messages. A new SQL error number needs a mapping in `Services/Common.cs`.
6. **Audit.** Any change to configuration, status or important data: `audit.Add("Action", "Entity", id)` before the `SaveChangesAsync` (or use `SaveNew` / `SaveChange`). Audit rows are written by the caller's next save.
7. **No deletes** of records that submissions reference: set `IsActive` or archive.
8. **Settings, not literals** for values that users see or rules use. Put them under a section in `appsettings.json` with a safe default; no passwords or keys there (user secrets only).
9. **Async with `CancellationToken`** for I/O. Use `AsNoTracking()` for reads you do not change. Select only the columns the screen needs.
10. **Web side.** Add the matching typed call and types (`add-web-page` skill). The web app must call it through `web/src/lib/api.ts`.

## Never
- Return a Google Drive link or file ID to learners; video goes through `playback-token` and `stream`.
- Log tokens, passwords or personal data.
- Accept `userId`, role or score from the client.

## Finish
Stop the API, `dotnet build`, then run the `verify` skill. Say how to call the endpoint (`/openapi/v1.json` in Development) and with which role.
