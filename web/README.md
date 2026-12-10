# MCC Training web app

React 19, TypeScript, Tailwind CSS 4 and Vite.

## Run in development

Use two terminals:

```powershell
# 1. API  (http://localhost:5080)
cd ..\api\MCCTraining.Api
dotnet run

# 2. Web  (http://localhost:5173)
cd ..\..\web
npm install
npm run dev
```

The first administrator is `admin@mcc.local`. To see the generated password, run `dotnet user-secrets list` in `api\MCCTraining.Api`.

## First-time content setup (as administrator)

1. Admin → Users: add or import staff, and approve self-registered accounts.
2. Admin → Courses: add a course, open **Manage**, add at least two sessions.
3. Create the assignment and its questions. Publish the assignment and the course.
4. Enrol staff.

Sessions need Google Drive access (see `..\api\README.md`). Enter each recording's real length: it decides when a session counts as completed.

## Publish (single site, for example IIS)

```powershell
npm run build
cd ..\api\MCCTraining.Api
dotnet publish -c Release -o ..\..\publish
Copy-Item ..\..\web\dist\* ..\..\publish\wwwroot -Recurse -Force   # create wwwroot first if missing
```

Serve it over **HTTPS**; the sign-in cookie does not work over plain HTTP on a server name. User secrets are not published, so set `ConnectionStrings__Default` and `Jwt__Key` as environment variables, and `App__ResetPasswordUrl` to the site's `/reset-password` address.
