---
name: add-web-page
description: Add or change a screen in the React web app (web/src) - page, route, role protection, API call, form, error messages, Tailwind styling. Use when the user says add page, new screen, UI, form, component, route, or a feature needs something to appear for staff or admins.
---

# Add a web page

Stack: React 19, TypeScript, Tailwind 4, Vite, `react-router-dom`. Pages are in `web/src/pages/`, shared pieces in `web/src/components/` (`ui.tsx`, `course.tsx`, `Layout.tsx`), types in `web/src/lib/types.ts`.

## Checklist
1. **Read a neighbour first.** Open the closest existing page (`Courses.tsx`, `Assignment.tsx`, `Admin.tsx`) and reuse components from `components/ui.tsx` before writing new ones.
2. **Route** in `web/src/main.tsx`:
   - Staff pages inside `<Route element={<Protected />}>`.
   - Evaluator: `<Protected roles={['Evaluator','Administrator']} />`.
   - Admin: `<Protected roles={['Administrator']} />`.
   - Public pages sit directly under `<Layout />` (Home, About, Contact, Register).
   The route guard only hides the page; the API must enforce the same role.
3. **API calls only through `web/src/lib/api.ts`** (`api<T>(path, options)`). Never call `fetch` directly: that module serialises token refreshes across tabs, and reusing a refresh token revokes all of a user's sessions. Access tokens stay in memory; do not put tokens in `localStorage`.
4. **Types** in `lib/types.ts` mirror the API DTOs (camelCase).
5. **Messages are plain English**: what went wrong and how to fix it. Catch `ApiError` and show its message; for anything else show a friendly line like "We could not save this. Check your connection and try again." Never show status codes, stack text or raw exceptions.
6. **States.** Every screen handles loading, empty, error and success. Disable buttons while saving to stop double submits. Forms validate for the user's benefit; the server is the real check.
7. **Accessibility.** Labels tied to inputs, buttons not divs, visible focus, keyboard reachable, sensible headings, colour not the only signal.
8. **Values users see or rules use** (limits, labels, statuses) come from the API or `lib/topics.ts`-style data, not scattered literals.
9. **Training index.** Topic slugs and prefixes live in `web/src/lib/topics.ts` and must match `ResourcesController` (`add-topic-or-assignment` skill).
10. No real personal data in sample text or placeholders (use example.com).

## Video player
`pages/Player.tsx` and the `progress` endpoint are one protocol: the client resends every range watched; the server accepts only new seconds, capped at 2x elapsed time (60 s maximum). That is why speed is limited to 2x. Change both sides together or not at all.

## Finish
`cd web; npm run build` (type-check plus production build), then the `verify` skill. If the app is running, load the page in the right role and check loading, empty, error and success.
