# Wayfarer mobile replacement — implementation plan

Status: implemented 2026-12-01 (Tasks 1–7 complete), extended 2026-12-02 with the
Director role, enquiries, casuals, claim approval, fingerprint unlock, Gate Log +
Security profile, eAttendance, the Director dashboard stats (`getHomeStats`),
the Material Clean UI pass (Material 3 tokens, Roboto, elevated cards, tonal
chips and outlined fields), casual self-service, HR casual/attendance, project-manager event/enquiry
creation with provisioned test accounts, event contact/limits and editing, the
person-type gate workflow with configurable options, and the shared contact
directory with call/SMS shortcuts. See the SDD ledger and final review.

Spec: `docs/superpowers/specs/2026-12-01-wayfarer-mobile-architecture.md`
Reference: `docs/superpowers/specs/2026-12-01-wayfarer-mobile-architecture.md`
Backend rules: `backend-rules.md`

## Goal

Replace the removed Next.js root with an Expo SDK 58 React Native app that uses the
packhouse shell, layering, auth and UI conventions, with one `wayfarer` tenant. The
first working slice: login against the live Wayfarer site, role-based tabs, an events
dashboard, event list and event detail (money, crew, claims) read from the deployed
Server Script APIs. Later-phase screens stay reachable as Coming soon.

## Global constraints

- Expo SDK 58 / React Native 0.88 / React 19 / Expo Router / TypeScript strict.
- Layering: `src/core` never imports tenants or composition; `src/tenants/wayfarer`
  imports only core and its own slice; `src/composition` is the only tenant-aware layer;
  `app/*` route files are thin shims.
- API: direct `/api/method/<bareCamelCase>` calls with the Frappe `sid` cookie.
  One fixed site (`extra.apiUrl`), `EXPO_PUBLIC_API_URL` dev override. No API key in
  the app, no Next BFF.
- Server Script responses arrive as `{ message: { result: { ok, data, meta } } }`;
  normalize in one helper.
- Read-only backend: do not deploy or change Server Scripts in this plan.
- No secrets in source; `.env.local` stays gitignored.
- TDD for pure logic (tab resolver, mappers, summary, store): failing test first.
- Verification: `npm test -- --ci`, `npm run typecheck`, `npm run lint`,
  `npx expo export --platform android` all pass.

## Tasks

### Task 1 — Scaffold Expo root

Create `package.json`, `app.json`, `app.config.js`, `eas.json`, `tsconfig.json`,
`eslint.config.js`, `jest.config.js`, `expo-env.d.ts`, `.gitignore`, `.env.example`,
brand icon/splash/logo PNGs, `README.md`. Install dependencies.

Expected: `node -e "require('./package.json')"` works; all config files parse;
`npm install` completes.

### Task 2 — Port core foundation

`src/core/storage`, `src/core/theme` (Material Clean tokens: Roboto, Material 3
purple roles, surfaces, elevation and status extensions), `src/core/config` (site URL), `src/core/date`,
`src/core/debug/debugLogStore`, `src/core/api/{log,dev-host,server-features,client}`,
`src/core/network/store`. Client unwraps nothing; it returns raw Axios data; adds
`unwrapScriptResult` for the `message.result` envelope.

Expected: imports resolve; no tenant references in core.

### Task 3 — Auth (single site)

Tests first: `__tests__/auth-repository.test.ts` for cookie extraction, envelope
parsing and role persistence helpers. Implement `src/core/auth/{api,repository,store}`:
form-encoded login, store `sid`, fetch roles from `getCurrentUserRoles`, full-name
fallback from the User doctype, hydrate/logout, `hasRole`. No biometric, no instance
picker.

Expected: tests RED → GREEN; auth store exposes `hasSession` and `roles`.

### Task 4 — UI kit and shell

Port and restyle `Screen`, `Button`, `Card`/`Alert`, `Input`, `Segmented`, `Dropdown`,
`Dialog`/`DialogHost`, `Toast`, `OfflineBanner`, `Skeleton`, `Spinner`, `FAB`,
`PendingScreen`, `ProgressBar`, `DateSelector`, `LabeledInput`, `DecisionChip`.
Remove audio/biometric/camera dependencies. Build `app/_layout.tsx` (fonts,
providers, auth gate), `app/index.tsx`, `app/login.tsx`, `app/(tabs)/_layout.tsx`.
`src/composition/server-screen.tsx` + `tab-resolver.ts`.

Expected: typecheck green; login form renders; tabs declared.

### Task 5 — Wayfarer tenant logic

Tests first: `__tests__/tab-resolver.test.ts` (role → tabs, safe defaults),
`__tests__/event-mappers.test.ts` (DTO normalization, status tone, money/date
formatting, margin fallback), `__tests__/event-summary.test.ts` (dashboard totals,
attention rules, upcoming ordering), `__tests__/events-store.test.ts` (load,
filter, pagination, stale response guard) with a mocked API module.

Implement `src/tenants/wayfarer/api/events-api.ts`, `state/events-store.ts`,
`state/event-detail-store.ts`, `lib/format.ts`, `lib/summary.ts`,
`lib/event-mappers.ts`, `navigation.ts`.

Expected: tests RED → GREEN.

### Task 6 — Wayfarer screens and routes

`features/home/HomeScreen.tsx`, `features/events/EventListScreen.tsx`,
`features/events/EventCard.tsx`, `features/events/EventDetailScreen.tsx`,
`features/claims/ClaimsScreen.tsx`, `features/profile/ProfileScreen.tsx`,
plus thin routes: `(tabs)/{home,events,claims,more,pay,gate,overview}.tsx`,
`event/[id].tsx`. Phase 3/4 routes render `PendingScreen`.

Expected: every tab resolves to a screen; event card opens detail; sign-out returns
to login.

### Task 7 — Verify and document

Run jest, tsc, eslint, expo export (android). Fix failures. Update `README.md` with
run/build/test commands and the backend contract. Append a change log entry to
`backend-rules.md` only if backend behaviour changed (it does not).

Expected: all four commands exit 0; export produces a bundle.

## Review focus

- Auth: cookie is the only session state; no password storage; 401 logs out.
- Role gating: unknown roles fall back safely; tabs never expose a screen a role
  cannot call.
- Money: KES numbers, no formatted strings from the API; margin null when revenue 0.
- Stale responses: switching filters quickly never shows the previous filter's rows.
- Envelope: both `message.result` and bare message shapes handled.
- No secrets, no Next.js leftovers, no dead imports.
