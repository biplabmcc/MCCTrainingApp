# MCC Training API

ASP.NET Core Web API (.NET 10) for the application described in `../PRD.md`, using the schema in `../database/MCCTrainingDB.sql`.

## Setup

1. Create the database: `sqlcmd -S localhost -E -I -b -i ..\database\MCCTrainingDB.sql`
2. In `MCCTraining.Api`, store the secrets (first run only):

   ```powershell
   dotnet user-secrets set "ConnectionStrings:Default" "<connection string with login>"
   dotnet user-secrets set "Jwt:Key" "<random text, 32 characters or more>"
   dotnet user-secrets set "Seed:AdminEmail" "<admin email>"
   dotnet user-secrets set "Seed:AdminPassword" "<10 characters or more>"
   ```

3. Keep database passwords in user secrets or environment variables, not in `appsettings.json`.
4. Run: `dotnet run` (http://localhost:5080). Health: `/health`. OpenAPI (Development): `/openapi/v1.json`.

Remove the `Seed:*` secrets after the first administrator exists.

## Course access

With `Training:OpenEnrollment` set to `true` (default), staff are enrolled in every published course when they open My Training. Removing an enrolment has no lasting effect in this mode; set it to `false` to control access per person.

`Training:LatestSessionsCount` (default 4, at most 24) sets how many recordings the home page lists under Latest trainings. Set it to 0 to hide the section.

## Google Drive

1. In Google Cloud, enable the Drive API and create a service account with a JSON key.
2. Share the recordings folder with the service account's email address (Viewer).
3. Set `Video:ServiceAccountKeyFile` to the key file path. Keep the file outside the project folder.

To work without Google, set `Video:LocalFolder` (Development only). A session with file ID `abc` then plays `<folder>\abc.mp4`.

### PDF documents

PDFs use the same key file as the recordings. Share each folder you use with the service account (Viewer). There are two ways to point the app at them:

- One folder per topic, anywhere in Drive: set `Resources:DriveFolders:<topic>` to its ID or link. Topics: `dotnet`, `oracle`, `frontend`, `backend`, `salesforce`, `vibecoding`, `agenticai`, `softskills`.
- One main folder: set `Resources:DriveFolderId` to it, and make these folders inside it:

`.Net`, `Oracle`, `FrontEnd`, `Backend`, `SalesForce`, `VibeCoding`, `AgenticAI`, `SoftSkills`

The PDFs can also sit in a subfolder named `PDF`. A topic's own folder wins over the main folder. Folder names are not case sensitive. Upload real PDF files: Google Docs and shortcuts are not listed. When neither setting covers a topic, its PDFs are read from `{Resources:Folder}\<topic folder>\PDF` on the server.

## Notes for the React client

- Proxy `/api` through the Vite dev server so the app and API share one origin. The refresh cookie is `Secure` and `SameSite=Strict`.
- Keep the access token in memory. On a 401, call `POST /api/v1/auth/refresh` once, and never in parallel: reusing a refresh token signs the user out.
- Request a playback token, then use `streamUrl` as the `<video src>`.
- Send watched ranges to `PUT /sessions/{id}/progress` every 15 seconds and on pause or exit. The server accepts at most 2x the elapsed time (60 seconds maximum per report), so limit playback speed to 2x.
- Errors are returned as ProblemDetails; show `title`.

## Before production

- Replace the `sa` login with a dedicated, least-privilege SQL login.
- Set `Registration:AllowedDomains` (for example `["yourcompany.com"]`).
- Set `Cors:Origins`, `App:ResetPasswordUrl`, `Smtp:*` and `AllowedHosts`.
- Supply secrets as environment variables, for example `Jwt__Key`.
- Persist Data Protection keys (needed under IIS or with several servers), or playback links stop working after a restart.
- Behind a reverse proxy, configure forwarded headers so rate limiting sees the real client address.

## Not included

- Google sign-in (optional in FR-01)
- Email notifications (FR-27)
- Scheduled check for moved or deleted Drive files
