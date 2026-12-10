# Web review checklist (`web/src`)

## Behaviour
- [ ] Loading, empty, error and success states are handled.
- [ ] Buttons are disabled while saving; no double submit.
- [ ] Forms help the user; the server is still the real check.
- [ ] Assignment answers still autosave as drafts (FR-17); a submitted attempt is read-only (FR-19).
- [ ] Progress and resume still work (FR-10, FR-12); dashboard states are Not started, In progress, Completed (FR-13).

## Messages
- [ ] Plain English: what went wrong and how to fix it. No status codes, exception text, ids or stack traces.

## Structure
- [ ] All API calls go through `web/src/lib/api.ts` (no direct `fetch`).
- [ ] No tokens in `localStorage`, `sessionStorage`, URLs or logs.
- [ ] Routes are under the correct `Protected` wrapper; the API enforces the same role.
- [ ] Types in `lib/types.ts` match the API DTOs.
- [ ] Reuses `components/ui.tsx`; no copy-pasted markup that already has a component.
- [ ] Topic slugs match `ResourcesController`.
- [ ] `Player.tsx` and the `progress` endpoint changed together.

## Accessibility
- [ ] Labels tied to inputs; real buttons and links; visible focus; keyboard operable.
- [ ] Heading order makes sense; images have alt text; errors use `role="alert"` or `aria-live`.
- [ ] Contrast is sufficient; colour is not the only signal; touch targets are large enough.
- [ ] Works at phone width.

## Safety and quality
- [ ] No `dangerouslySetInnerHTML`; user text is rendered as text.
- [ ] No real personal data in placeholders or sample text.
- [ ] No `any` casts hiding type errors; no unused state or effects with missing dependencies.
- [ ] Effects clean up timers and listeners; lists have stable keys.
- [ ] `npm run build` passes.
