# Wayfarer mobile app — architecture study and design

Status: adopted — implemented 2026-12-01 (see `docs/superpowers/plans/2026-12-01-wayfarer-mobile-replacement.md`)
Date: 2026-12-01
Source studied: `/home/jk/Projects/upande-packhouse` (Expo app, 177 files excluding `node_modules`/`dist`)

## Intent

Build the Wayfarer field app from the "Wayfarer Field App" artifact as an **Expo React Native** app, reusing the architecture of the `upande_packhouse` mobile app: same shell, same layering, same API/auth approach, same state and UI conventions, same release process. The existing Next.js scaffold was **not** the target runtime and was replaced. Only the `create-next-app` scaffold was ever committed, so there was no BFF work to archive; git history is the record.

The backend stays: Server Scripts of type API on the Wayfarer Frappe site, documented in `backend-rules.md`. The Expo app talks to them directly with the user's Frappe session cookie, exactly as packhouse does.

## What the packhouse app is

### Stack

- Expo SDK 58, React Native 0.88, React 19, Expo Router 58 (file-based routes).
- TypeScript strict, path alias `@/*`, ESLint (`eslint-config-expo` + import boundaries), Jest (`jest-expo`).
- Zustand for state, Axios for HTTP, AsyncStorage for persistence.
- Expo Camera / scanning, expo-audio, expo-updates, EAS build profiles, config plugins, patch-package.
- `AGENTS.md` says: Expo has changed — read the exact v58 docs at `https://docs.expo.dev/versions/v58.0.0/` before writing code.

### File structure

```
app/                          Expo Router routes. Each is a 1–3 line shim.
  _layout.tsx                 Providers + auth gate + Stack + OfflineBanner + DialogHost
  index.tsx                   Redirect: session ? /home : /login
  login.tsx                   Instance + credentials (or biometric card)
  biometric-lock.tsx          Optional OS biometric gate
  home.tsx, settings.tsx, ... Feature routes
  camera-scanner.tsx          Modal routes
  camera-capture.tsx
src/
  composition/                Wires tenants into the app
    drawer-resolver.ts        getDrawer(): DrawerItem[]
    server-screen.tsx         serverScreen(feature, Screen) wrapper
  core/                       Shared infrastructure. Never imports tenants or composition.
    api/                      client.ts, log.ts, upload.ts, server-features.ts, dev-host.ts
    auth/                     api.ts, repository.ts, store.ts, roles-api.ts,
                              known-instances.ts, server-change.ts, restart.ts, ServerSection.tsx
    storage/                  AsyncStorage keys + get/set/remove
    network/                  online/offline store (OS + API failures)
    theme/                    COLORS, spacing, radius, fontFamily, typography, shadow
    ui/                       Button, Card, Screen, Dialog, DialogHost, Toast, SideMenu,
                              DateSelector, Segmented, Dropdown, Input, Skeleton, Spinner, FAB…
    tenant/                   TenantProvider, instance-mapper, station config, types
    version/                  APP_VERSION/APP_NAME, app/server version reporting
    updates/                  OTA/APK update checks and install
    pdf/ scanning/ audio/ debug/
  tenants/
    karen/                    One tenant's slice
      api/                    One typed module per feature
      state/                  One zustand store per feature
      features/               Screen components (+ sheets/dialogs)
      navigation.ts           Drawer items
      repository/             Server DTO → app model where needed
    kikwetu/ xflora/ mona/ tambuzi/
__tests__/                    Jest tests (pure stores/mappers/core helpers)
scripts/                      version.mjs, publish-ota.mjs, setup-signing.sh, upload-secrets.sh
plugins/                      Expo config plugins (release signing, build tuning)
patches/                      patch-package fixes
assets/                       Icons/splash/fonts
app.json                      Source of truth for app config/version
app.config.js                 APP_VARIANT=development overrides
eas.json                      development / preview / production profiles
```

### Layering rules (enforced by ESLint)

- `src/core/**` may not import `src/tenants/*` or `src/composition/*`.
- Each `src/tenants/<t>/**` may import only `src/core/*` and its own slice; never another tenant, never `src/composition/*`.
- `src/composition/*` is the only place that knows the tenants.
- A route file (`app/*.tsx`) imports a feature screen from a tenant (usually through `serverScreen`) and nothing else.

### Shell and navigation

- `app/_layout.tsx` mounts: `GestureHandlerRootView` → `SafeAreaProvider` → `UpdateProvider` → `TenantProvider` → `DrawerItemsProvider` → `ToastProvider` → `StatusBar` + `Stack` + `OfflineBanner` + `DialogHost`.
- Auth gate in `_layout.tsx`: no session → `/login`; session + biometric locked → `/biometric-lock`; otherwise `/home`.
- Navigation is a **Stack**; there is no tab navigator. The "drawer" is a custom `SideMenu` modal (`src/core/ui/SideMenu.tsx`) opened from `Screen`'s header; items come from `useDrawerItems()` / `DrawerItem[]`.
- Modal routes (`camera-scanner`, `camera-capture`, `debug-log`) are declared in the Stack.

### Feature layering

```
app/<route>.tsx                 1–3 lines: serverScreen('Dispatch', KarenDispatchScreen)
  ↓
features/<x>/<X>Screen.tsx      UI: Screen wrapper, ruled sections, buttons, lists, dialogs
  ↓
state/<x>-store.ts              zustand: loading/saving/error, actions, mapping,
                                optimistic updates, stale-response guards, persistence
  ↓
api/<x>-api.ts                  Typed DTOs + GET/POST calls to /api/method/...
  ↓
src/core/api/client.ts          Axios instance: base URL, Cookie sid, logging, errors
```

- `repository/` is used where server data needs a stable app model (e.g. station).
- Stores are the orchestration layer: they call APIs, map raw DTOs to view models, and expose actions to screens. Screens do not call Axios directly.
- Route files contain no logic; `serverScreen(feature, Screen)` focuses the feature's requests and shows "Coming soon" if the site lacks a method.

### API structure

One shared Axios instance in `src/core/api/client.ts`:

- Base URL read from AsyncStorage (`instanceUrl`), with a dev-host rewrite for LAN IP changes.
- `Cookie: <stored sid cookie>` on every request; session-cookie auth, no API key.
- Default `Content-Type: application/json`, 30 s timeout.
- Request/response logging with the cookie redacted; network events recorded for the debug screen.
- Response interceptor maps errors with `mapAxiosError`: Frappe `_server_messages` (double-encoded JSON) → plain text, HTML stripped, 503 `SessionStopped` → "server is being updated", otherwise `exc.message` / `exc_type` / Axios message.
- Uploads use `fetch` + `FormData` (not the Axios client, whose JSON header breaks multipart).

Feature API modules:

- Export raw DTO types (`RawLoadedOrder`, `RawDispatchTruck`, …) and an object of functions (`karenDispatchApi.fetchLoadedOrders`, `.createOrUpdateDispatch`).
- Endpoint paths are `/api/method/<dotted backend method>`; GET with `params`, POST with `data`.
- No generated client; hand-written, typed, one module per feature.
- Stores unwrap the server's varying envelopes (`{ message: { status, data } }`, stringified JSON, or `message.result` for Server Script APIs) and map to view models.

Auth (studied in detail):

- `POST /api/method/login` (form-encoded `usr`/`pwd`) → `Set-Cookie` with `sid`; the cookie is stored in AsyncStorage and sent as `Cookie` on every call.
- After login: `getCurrentUserRoles` for `user`, `full_name`, `roles`; the real full name is read from the User doctype because the login body's `full_name` is often blank.
- Session state = a cookie is stored. Soft logout drops the cookie + roles; "forget device" wipes everything. Biometric is optional: the password is stored in AsyncStorage, the OS prompt is shown, then the credentials are replayed to `/api/method/login` to refresh the cookie.
- Multiple instances: URL picker + known-instances list; server-scoped data is cleared on switch, and the JS restarts.

### State and UI

- Zustand per feature; no Redux/React Query.
- Store shape: `loading`, `saving`, `error`, feature data, selected date/location/truck, `lastOutcome`, and actions (`load`, `save`, `setDate`, `reset`, …).
- Mapping functions convert raw snake_case DTOs to camelCase view models.
- AsyncStorage remembers user choices between launches (selected location, seals, box-label history) under `StorageKeys`.
- Screens use the custom UI kit, not a third-party component library:
  - `Screen` (safe area, centred title, menu button, scroll/refresh/loading/error/footer)
  - `Button`, `Card`/`Alert`, `Dialog`/`DialogHost`, `Toast`, `SideMenu`
  - `DateSelector`, `Segmented`, `Dropdown`, `ItemGroupFilter`, `Skeleton`, `Spinner`, `FAB`
- Theme: DM Sans (regular/medium) + Poppins (semi/bold), black/white/grey tokens, spacing 4/8/12/16/24/32, radius 6/10/14/pill, subtle shadows.
- `useToast` for success/error; `showDialog` for app-styled confirmations.
- No offline queue; a network store flips a banner after OS/API failure signals.

### Build, release, tests

- `app.json` is the source of truth (name, slug, scheme, version, versionCode, icons, splash, permissions, plugins).
- `app.config.js` turns `APP_VARIANT=development` into a separate dev package/scheme with OTA disabled.
- `eas.json` profiles: development (dev client, internal), preview (APK), production (autoIncrement, production channel).
- `scripts/version.mjs`: odometer versioning (patch 0–99, minor 0–49), deterministic Android `versionCode = (major*50+minor)*100+patch`, and `runtimeVersion = major.minor` for OTA compatibility; writes `app.json` + `package.json`, produces release notes from conventional commits.
- `scripts/publish-ota.mjs`: exports the JS bundle, writes `ota/android/<runtime>/manifest.json`, published to GitHub Pages; Frappe proxies the manifest with the protocol header.
- `.github/workflows/pr.yml`: lint, `tsc --noEmit`, `jest --ci`, `expo install --check`, `expo-doctor`, debug APK build.
- `.github/workflows/release.yml`: one version step per merge; same runtime → OTA bundle; new minor/major → signed APK attached to a GitHub Release. Signing via config plugins and secrets.
- Tests: `jest-expo`, AsyncStorage module mapped to its plain mock, pure store/mapper/core tests under `__tests__/`. No component tests.

## Proposed Wayfarer architecture

### Stack and shell

- Expo SDK 58 (read the v58 docs first), Expo Router, TypeScript strict, Zustand, Axios, AsyncStorage, Jest.
- Same shell: `app/_layout.tsx` providers + auth gate + Stack + `OfflineBanner` + `DialogHost`.
- Same layering and ESLint boundaries; **one tenant slice**: `src/tenants/wayfarer/`.
- Main navigation: the artifact uses bottom tabs per role. Expo Router `Tabs` can carry the role tabs; detail screens are Stack routes. We can keep packhouse's custom `Screen`/`SideMenu` for secondary navigation or replace the drawer with the role tabs. Recommendation: use `app/(tabs)/_layout.tsx` for the role's main tabs and a Stack for details; keep `Screen` for the header/refresh/error shell. This preserves the artifact's UX while keeping the packhouse layering.

Proposed tree:

```
app/
  _layout.tsx                 providers + auth gate + Stack
  index.tsx                   session ? /(tabs)/home : /login
  login.tsx
  (tabs)/
    _layout.tsx               role-based tabs (Tabs.Screen href null when not allowed)
    home.tsx
    events.tsx
    claims.tsx
    more.tsx                  (or gate/overview for guards/supervisors)
  event/[id].tsx
  claim/[id].tsx
  claim/new.tsx
  enquiry/[id].tsx
  casual/[id].tsx
  casual/new.tsx
  guard/new.tsx
  book-in/[type].tsx
  entry/[id].tsx
  pay.tsx
  profile.tsx
  log.tsx
  onsite.tsx
  overview.tsx
  guards.tsx
src/
  composition/
    tab-resolver.ts           role → tabs
    server-screen.tsx
  core/
    api/ auth/ storage/ network/ theme/ ui/ version/ updates/ scanning/ upload/
  tenants/wayfarer/
    api/                      events, claims, enquiries, casuals, security, pay
    state/                    events, claims, enquiries, casuals, security, pay, auth-ui
    features/                 EventList, EventDetail, ClaimDetail, ClaimNew, Casuals, Enquiries,
                              Gate, OnSite, GateLog, Overview, Guards, Pay, Profile
    navigation.ts
    repository/
__tests__/
scripts/ plugins/ patches/ assets/
```

### API and auth

- Same Axios client (session cookie, base URL, error mapping, upload).
- Feature API modules call our **Server Script API methods** directly:
  - `healthCheck`, `listEvents`, `getEvent`, `getCurrentUserRoles` (built)
  - next: attendance/claims writes, enquiries, casuals, security, payroll
  - paths are `/api/method/listEvents` etc. (bare camelCase, no prefix, per `backend-rules.md`)
- Auth: **direct packhouse pattern** — login → `sid` cookie in AsyncStorage → `Cookie` on every call → `getCurrentUserRoles` → role-based tabs. No Next.js BFF; the browser/Next-specific cookie jar code is not part of the Expo app.
- Single Frappe site: no instance picker. The API base URL comes from app config (e.g. `expo.extra.apiUrl`, with a dev override). The login screen is email/phone + password; the session flow, roles and full-name fallback are the same.
- First login: add a `mustChangePassword` flag/flow (not in packhouse) so the temporary-password decision from the KB is honored. The change-password screen posts to a Wayfarer endpoint or Frappe's standard password method.
- Biometric: **implemented 2026-12-02.** The packhouse flow (enable in More, OS prompt, replay the password to refresh the session, launch lock) is used, but the password is kept in the OS keychain/keystore via SecureStore and written only after `verify_password` confirms the signed-in user. It is native-only and optional.
- Roles: `getCurrentUserRoles` currently returns standard Frappe roles; the Wayfarer roles still need creating. Until then, the tab resolver maps the available roles to a safe default (e.g. Event Manager tabs for `Projects User`). Once the roles exist, the mapping is explicit.

### Theme and UI

- The implemented direction is **Wayfarer Field — Ink & Spring Operations** (final Stitch design system, adopted 2026-12-17):
  - **Type:** Plus Jakarta Sans 400/600/700 for UI; Space Mono 400/700 for KES amounts, plates, IDs, times and references.
  - **Palette:** white canvas `#FFFFFF`; soft tonal containers `#F4F5F3` (`#EAEFE7` / `#E4EAE1` variants); ink `#0B0E0C`; Wayfarer forest/action fill `#087A3B`; primary `#005F2C`; spring/logo `#0ADB58`; secondary text `#4A544D`; outline `#6F7A6E`; border `#E7EAE3`; error `#BA1A1A` on `#FFDAD6`; success background `#E6F9EC`; warning `#8F4F06` on `#FDF0DD`. Blue is never used.
  - **Shapes and elevation:** pill buttons, search bars, badges and floating bottom nav; 24 px radius soft tonal cards, tracking containers and ink hero cards; 16 px inputs and inner white fact strips. Only the floating nav pill and modal sheets carry the ambient shadow.
  - **Patterns:** ink hero financial card with white pill actions; pill search bar with black circular filter button; 3-step horizontal progress stepper; floating pill bottom nav (active tab = ink pill with icon + label); segmented pill control with ink active thumb; soft pill status badges; 48 px inputs with `#F4F5F3` fill and `#E7EAE3` border; sticky white footer with full-width forest pill button; bottom sheets (dropdown, dates, filters) with 24 px top radius.
  - **Screen hierarchy:** tab-root screens use display-lg-mobile 28/34 bold titles with optional label-sm subtitles/accessories; stack screens use a compact centered title-sm back header. Navigation transitions are instant on tabs and slide on stack screens.
  - Loading states use soft shimmer skeletons and the monogram brand loader; light scheme is wired throughout (`userInterfaceStyle: light`), with the dark palette tokens recorded in `src/core/theme/index.ts`.
- All old design systems (Arlo, Mellow, Heritage Fairway) and their packages/assets are removed. Shared primitives live in `src/core/ui` (`Screen`, `Card`, `Button`, `Input`, `Dropdown`, `DateSelector`, `DateRangeFilter`, `SearchField`, `Segmented`, `FilterPills`, `PillSelect`, `StatusChip`, `Toggle`, `FAB`, `EmptyState`, `Dialog`, `Toast`, `Skeleton`).

### Backend

- Unchanged: Server Scripts of type API, `backend/rules`, deploy script. The app calls them as the signed-in user.
- Add role/capability checks to endpoints before production; the BFF is gone, but the scripts still use `frappe.db.sql`/`frappe.get_all` which bypass permissions.
- The Next.js BFF/auth route handlers were removed with the Next.js root. Only the `create-next-app` scaffold was committed, so nothing needed archiving.

### Build and release

- Start with `app.json`, `app.config.js`, `eas.json`, `scripts/version.mjs` and a minimal PR CI (lint, `tsc`, jest). Add OTA/APK publishing once the app is stable.
- Android package/scheme: e.g. `com.wayfarerevents.field`, scheme `wayfarerevents`; dev variant `…dev`.
- The site is HTTP today. The packhouse app allows cleartext for dev benches; for production, HTTPS is required.

## Migration plan

Phase 0 — preserve and approve
- Archive the Next.js scaffold and BFF/auth code (e.g. `archive/nextjs/` or a branch). Keep `backend/`, `backend-rules.md`, and this doc. **Done:** only the `create-next-app` scaffold existed in git; history is the archive.
- Approve this architecture and the open decisions below. **Done 2026-12-01.**

Implementation status (2026-12-02): Phases 0–1 are complete. Phase 2 is live on
the read side (event list/detail, money, crew, claims), the Director can approve
an expense claim, and eAttendance writes event-crew attendance. Phase 3's read
side is live: enquiries (with cost lines) and the casuals directory (grouped all
/ with event / no event, with crew assignment and attendance history). Phase 4
has its first slice: a Gate Log DocType, a Security role/profile, the gate entry
screen and app-side gate logging, with Supplier / Purchase Order / Delivery Note
/ Event / Vehicle links. Biometric unlock is implemented with the password in
the OS keychain/keystore (SecureStore). Payroll writes and the remaining gate
roles/doctypes wait on the backend gaps in `backend-rules.md` section 10.

Phase 1 — scaffold and shell
- Create the Expo SDK 58 app at the repo root (package.json, app.json, config plugins, tsconfig, ESLint, Jest).
- Port core: storage, theme/UI kit, API client, auth (single site), network, version.
- Build the shell: `_layout`, auth gate, login, role tab resolver, `Screen`/toast/dialog.
- Verify login against the live site with a real test account.

Phase 2 — events and claims
- `listEvents` / `getEvent` APIs + stores + event list/detail (overview, crew, expenses, profit).
- Attendance save (implemented 2026-12-02 as eAttendance); claim list/detail/create/approve/reject (approve implemented; reject needs a backend state).
- Tests for mappers/stores.

Phase 3 — people and enquiries
- Casuals list/detail/create; enquiries list/detail/quote/order/project.
- Pay screen; profile/settings.

Phase 4 — security and payroll
- Gate/visitor/guard/contractor doctypes + APIs; book-in/out; gate log; supervisor overview; guards. The Gate Log DocType, Security role, gate entry and gate log list are implemented; separate visitor/guard/contractor doctypes and the supervisor overview are not.
- Payroll run/pay API (currently only desk JS).

Phase 5 — release
- APK build, PR CI, versioning; OTA later.

## Open decisions

1. **Replace the Next.js root with Expo** (recommended) or add Expo in `mobile/` and keep Next at the root? Replacing is the only clean Expo Router root; the Next scaffold is a placeholder.
2. **Archive location**: `archive/nextjs/` in the repo vs a branch. Recommendation: archive folder + keep the committed history.
3. **Biometric in v1**: include the packhouse pattern (password in AsyncStorage) or skip until later? **Decided and implemented 2026-12-02:** the packhouse flow (enable in More, OS prompt, replay the password to refresh the session, launch lock), but the password is kept in the OS keychain/keystore via SecureStore, not AsyncStorage, and is only stored after the user confirms their current password.
4. **Navigation**: role bottom tabs (artifact) vs the packhouse drawer. Recommendation: tabs for the role's main screens, Stack for details; keep the `Screen` shell.
5. **Roles**: create the six Wayfarer roles in Frappe before Phase 2, or map standard roles temporarily? Recommendation: create them after the shell, before role-based tabs go live.
6. **Single site URL**: fixed in app config vs a login instance picker. Recommendation: fixed, with a dev override.

All six were settled on 2026-12-01: the Next.js root was replaced (only the
scaffold existed); git history is the archive; biometrics were added on
2026-12-02 with SecureStore plus a launch lock; role bottom tabs are used with
the `Screen` shell; standard Frappe roles map to the safe defaults until the
Wayfarer roles exist; one site is fixed in `app.json` with
`EXPO_PUBLIC_API_URL` as the dev override.

## Risks

- Expo SDK 58 APIs differ from older Expo; read the versioned docs before writing code (packhouse `AGENTS.md` says the same).
- ~~Replacing Next.js loses the BFF auth work; preserve it in the archive.~~ Resolved: the only committed Next.js code was the `create-next-app` scaffold, so no BFF work was lost.
- The site is HTTP; native cleartext works but production needs HTTPS.
- The Wayfarer roles/users/first-login reset are still missing; the app can log in as an existing user only.
- Server Script endpoints still need role checks; `frappe.db.sql`/`frappe.get_all` bypass permissions.
- Data gaps on PROJ-0012/13 and draft sales orders will show in the app.
