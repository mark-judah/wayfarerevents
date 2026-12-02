# Wayfarer Field App

Expo React Native app for Wayfarer event operations: events, money, crew and
claims, signed in as the user against the Wayfarer Frappe site.

The original Next.js scaffold was removed. The backend is unchanged: Server
Scripts of type `API` on the Wayfarer Frappe site, documented in
[`backend-rules.md`](backend-rules.md). The app calls those methods directly
with the Frappe session cookie, using the same shell, layering and conventions
as the Upande Packhouse mobile app.

- Architecture study and decisions:
  [`docs/superpowers/specs/2026-12-01-wayfarer-mobile-architecture.md`](docs/superpowers/specs/2026-12-01-wayfarer-mobile-architecture.md)
- Implementation plan:
  [`docs/superpowers/plans/2026-12-01-wayfarer-mobile-replacement.md`](docs/superpowers/plans/2026-12-01-wayfarer-mobile-replacement.md)

## Stack

Expo SDK 58, React Native 0.88, React 19, Expo Router, TypeScript strict,
Zustand, Axios, AsyncStorage, Jest (`jest-expo`).

## Setup

```bash
npm install
cp .env.example .env.local   # optional: point at another site
npm start
```

The API site is `expo.extra.apiUrl` in `app.json` (`http://162.35.44.124`).
`EXPO_PUBLIC_API_URL` overrides it for a dev run. The site is HTTP today;
Android permits cleartext for this build. iOS ATS blocks a plain-HTTP public
host, so iOS needs the site on HTTPS.

## Commands

```bash
npm start             # Metro / Expo Go
npm run start:dev     # Metro / dev client (APP_VARIANT=development)
npm run android       # build and open the native Android app
npm run typecheck     # tsc --noEmit
npm run lint          # eslint (layering boundaries included)
npm run test:ci       # jest
npm run export:android # bundle check without a device
npm run version:next  # print the next mobile-kit version and release type
npm run version:apply # apply that bump to app.json + package.json
npm run ota:build     # build the static OTA bundle into ota/
npm run kit:doctor    # mobile-kit self-check
```

PR CI (`.github/workflows/pr.yml`) runs lint, typecheck, Jest, an Android
bundle export, `expo install --check` and `expo-doctor`.

Release builds read the keystore from Gradle properties so no secret is
committed. CI uses the mobile-kit names `UPANDE_STORE_FILE`,
`UPANDE_STORE_PASSWORD`, `UPANDE_KEY_ALIAS` and `UPANDE_KEY_PASSWORD`; local
builds can still use the older `WAYFARER_*` names. Without them, a release build
falls back to debug signing.

## Releases

Every push to `main` runs `.github/workflows/release.yml`, which calls
`mark-judah/upande-mobile-kit` v0.18.1. The kit advances `app.json` by one
version, publishes the OTA bundle to the `gh-pages` branch, builds a signed APK
when native code changed or `[apk]` is in the newest commit, then tags the
version and creates the GitHub Release. `upgrade-kit.yml` opens the weekly kit
upgrade pull request.

The first release is an APK (`[apk]` is in the launch commit), because no phone
has the app yet. The public repository is `mark-judah/wayfarerevents`. Before the
first push:

1. Add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
   `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` as Actions secrets. If they are
   missing the APK is debug-signed and cannot later be upgraded by a release-key
   build without uninstalling first.
2. In the repository, enable Actions read/write permissions and GitHub Pages
   from the `gh-pages` branch (root folder). Pages is needed for OTA delivery;
   the first APK builds either way.

OTA delivery also needs the `upande_mobile` Frappe app installed on
`http://162.35.44.124` and `Wayfarer Field` registered there with
`register_app`. Until that is done the APK installs and runs, but update checks
against the manifest endpoint will fail; APK releases still publish normally.

Native builds target physical ARM phones (`armeabi-v7a,arm64-v8a`). For an x86
emulator, lift the filter for that run:
`./gradlew assembleDebug -PreactNativeArchitectures=x86_64`.

## Structure

```
app/                      Expo Router routes (thin shims)
  _layout.tsx             providers + auth gate + Stack
  index.tsx               session ? tabs : login
  login.tsx               email + password
  (tabs)/                 role-based bottom tabs
  event/[id].tsx          event detail
src/
  composition/            role → tabs, serverScreen wrapper
  core/                   api, auth, storage, network, theme, ui, version
  tenants/wayfarer/       api, state, features, navigation (the only tenant)
__tests__/                pure mapper/store/resolver tests
backend/                  Server Script sources + deploy script
docs/                     architecture and plan
```

Layering is enforced by ESLint: `src/core` never imports tenants or
composition; the tenant imports only core and itself; composition is the only
tenant-aware layer.

## Sign-in

`POST /api/method/login` (form-encoded `usr`/`pwd`) returns a `sid` session
cookie; the app stores it in AsyncStorage and sends it as `Cookie` on every
request. Roles come from the deployed `getCurrentUserRoles` method and drive
the tabs. Unknown or standard Frappe roles fall back to the Event Manager tab
set. Multi-site pickers are not part of v1; biometric unlock is optional and
native-only.

## Status

Working app against the deployed backend. The UI follows the **Mellow**
system with Wayfarer's own black-and-spring-green mark: a near-white canvas,
floating white cards, near-black ink for KPI cards and primary actions, the
logo's `#0ADB58` green used sparingly, one Inter family (400-800), a floating
tab bar, flat editorial detail pages, one compact card language across the list screens, and
shimmer skeletons plus an animated brand loader while loading. The app icon,
splash mark and loader are each a cleaned, purpose-built version of the
supplied Wayfarer logo.

- login, session hydrate, sign-out, optional fingerprint/face unlock
- role-based tabs (Home, Events, Enquiries, Casuals, Claims, More for
  Director/Administrator; event/project managers add events and enquiries; HR
  Manager sees casuals + attendance; Casual sees My events, personal Claims,
  Pay and More; Security sees Gate log + More only)
- dashboard (live/open events, revenue, profit, attention rows, a month calendar
  with a selected-day event agenda and month navigation), plus
  Director/Administrator cards for enquiries, casuals, attendance today and gate
  activity, each linking into its screen and refreshed on focus/pull
- event list with status filter, search, pagination and an event-creation form for
  Director/Administrator/project managers. Event fields: project/event name,
  dates, location, event contact and phone, max casuals and max days. An event
  can be created from an unlinked enquiry, linking both records. Event detail can
  call the contact and open an edit form
- event detail: hero, P&L, collections, crew + attendance, claims
- claim detail; the Director can approve (sanction and submit) a draft claim,
  while payment stays in ERPNext
- enquiries list/detail with cost lines and linked quotation/order/project;
  Director/Administrator and event/project managers can create a new enquiry
  (customer, phone, event type, guests, date)
- contacts directory under More for Director/Administrator, project managers and
  HR: employees, suppliers, contractors, visitors, customers (enquirers) and event
  contacts, with call and SMS shortcuts when a phone exists
- casuals directory grouped All / With event / No event, with the current crew
  assignment (role, days, rate) and attendance; casual detail shows every event
  assignment and the attendance history with the event attended. Director,
  Administrator and HR Manager can add a casual (Active Casual Employee record)
  with phone, ID number, location, next of kin and NOK phone, optionally creating
  their app login with an email and strong password
- a Director role that sees every built tab and can approve expense claims
  (sanctions the full claimed amount and submits the claim), mark eAttendance,
  and open the gate log from More
- **Gate Log** (new DocType + Security role) now has a purpose-built form per
  person type:
  - Visitor: name, ID, phone, employee host and visit purpose
  - Casual: search the employee directory and check in
  - Staff: search staff and optionally select a vehicle
  - Company Vehicle: driver, vehicle/registration, purpose, destination, mileage,
    and optional delivery note
  - Contractor: contractor supplier, service, vehicle registration, driver/phone
  - Supplier: supplier, person, phone, vehicle, delivery note, activity, payment
    mode and optional purchase order
  Purposes, contractor services, supplier activities and payment modes come from
  configurable doctypes and can be extended from the form. Entries carry the
  server time and signed-in security officer, and are idempotent by client id.
  The gate form records arrivals only; an open visit has a **Check out** action
  on the gate log, which records the matching exit without opening a form.
- all search fields filter as you type. The gate log and link pickers debounce
  their server searches, and returning from a create/edit screen reloads the
  list or detail behind it automatically.
- **eAttendance**: pick a date and see every event running that day with its
  Present / Half / Absent / Unmarked counts. Tap an event to mark its crew, or
  use **Mark all present**, then save to `Attendance` with the event in
  `custom_project`. Available to Director/Administrator and HR Manager
- **Casual self-service**: My events lists only the signed-in casual's crew
  assignments (dates, venue, role, rate, attendance). Claims lists only their own
  expense claims; **New claim** requires a project and files a draft against an
  assigned event for Director approval; the project is stored on the claim and
  its expense line
- **fingerprint/face unlock**: enable from More after confirming the password;
  the password is kept in the OS keychain/keystore (SecureStore), and the app
  locks on launch with the packhouse-style biometric prompt. Sign-out keeps the
  stored credential (packhouse behaviour) so the same device can sign back in
  with fingerprint; on a shared phone use “Forget this device” to remove it.
- profile, sign-out, self-service password change, fingerprint unlock, and an
  on-device request log
- test-account provisioning: `python3 backend/create_test_accounts.py` creates
  the Casual and Security role profiles and test users idempotently, links the
  casual Employee and one example-event crew assignment, and verifies both
  logins. It never deletes users or roles; test passwords come from environment
  variables and are not stored in the repo

Payroll writes remain Coming soon. The backend gaps are tracked in
`backend-rules.md` section 10.

The Gate Log DocType and Security role are created by
`python3 backend/deploy_gate_log.py` (with `.env.local` sourced), not by a
Server Script. `python3 backend/deploy_wayfarer_schema.py` then adds the event,
casual, supplier and gate fields, creates the configurable gate-option doctypes
with defaults, adds the Contractor supplier group, and installs the Event/Gate/
People/Buying cards in the Events workspace. Biometrics use native modules, so a new dev/production build is
required after pulling these changes; the web build has no OS biometric prompt.
