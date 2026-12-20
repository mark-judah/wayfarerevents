# Wayfarer Field

Expo React Native app for Wayfarer event operations: events, enquiries, crew,
attendance, gate security, vehicle plans, finance, payroll, claims and master
data — all driven directly from the phone against the Wayfarer Frappe site.

The app calls deployed Frappe Server Script APIs directly with the signed-in
user's session cookie. The backend contract and Server Script source live in
[`backend-rules.md`](backend-rules.md) and [`backend/`](backend/).

## Stack

Expo SDK 58, React Native 0.88, React 19, Expo Router, TypeScript strict,
Zustand, Axios, AsyncStorage, `expo-secure-store`, `expo-updates`, Jest
(`jest-expo`), ESLint with layering checks.

## Setup

```bash
npm install
cp .env.example .env.local   # optional: point a dev run at another site
npm start
```

The API site is `expo.extra.apiUrl` in `app.json` (`http://162.35.44.124`).
`EXPO_PUBLIC_API_URL` overrides it for a dev run. The site is HTTP today;
Android permits cleartext for this build. iOS ATS blocks a plain-HTTP public
host, so iOS needs the site on HTTPS.

`.env.local` is gitignored and holds deploy-only credentials when running the
backend deployment scripts. Never commit it, and never put an API key or
Administrator secret in the app.

## Commands

```bash
npm start              # Metro / Expo Go
npm run start:dev      # Metro / dev client (APP_VARIANT=development)
npm run android        # build and open the native Android app
npm run typecheck      # tsc --noEmit
npm run lint           # eslint (layering boundaries included)
npm run test:ci        # jest
npm run export:android # Android bundle check without a device
```

PR and `main` checks (`.github/workflows/pr.yml`) run lint, typecheck, Jest,
an Android bundle export, `expo install --check` and `expo-doctor`.

## Design

The app uses the **Field Operations** visual system: deep forest `#224117` and
lime `#C6F552`, Plus Jakarta Sans (400/600/700/800) with Space Mono for metadata,
pale-green gradient headers with concentric rings, white bordered cards with
soft inner strips, and a floating pill navigation dock whose active tab expands
into a lime capsule. Page titles stay on one line and fit down automatically.

## Releases and OTA

Every push to `main` runs `.github/workflows/release.yml`. The workflow advances
the app version, publishes the OTA bundle to the `gh-pages` branch, updates the
GitHub Release and version tag, and builds a signed APK when native code changed
or an APK is requested. Commit message flags control the release:

- `[ota]` — OTA-only release, no APK
- `[apk]` — also build and attach an APK on the same runtime
- `[native]` — native code changed: new runtime and an APK
- `[major]` — major version bump and an APK

The first install needs an APK (built on a native/`[apk]` release); later JS,
screens and asset changes ship over the air through `expo-updates`.

### OTA delivery

OTA delivery does **not** require an extra mobile package on the Frappe server.
Releases publish the Expo Updates manifest and bundle to GitHub Pages
(`expo.extra.otaBaseUrl`), and a deployed Frappe Server Script
(`backend/serverScripts/otaManifest.py`) serves the manifest for the app's
current runtime. Nginx adds the Expo Updates response headers
(`expo-protocol-version: 1`, `expo-sfv-version: 0`) on that endpoint.
`expo.updates.url` in `app.json` points at the Server Script endpoint.

The runtime version in `backend/serverScripts/otaManifest.py` must match
`expo.runtimeVersion` in `app.json`; native releases need new runtime numbers
and a matching APK.

### Android signing

Release builds read the keystore from Gradle properties so no secret is
committed. CI expects these Actions secrets:
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD` and `ANDROID_KEY_SHA256`. Local release builds can pass
`WAYFARER_STORE_FILE`, `WAYFARER_STORE_PASSWORD`, `WAYFARER_KEY_ALIAS` and
`WAYFARER_KEY_PASSWORD` to Gradle. Without signing properties, the build falls
back to debug signing.

Native builds target physical ARM phones (`armeabi-v7a,arm64-v8a`). For an x86
emulator, lift the filter for that run:
`./gradlew assembleDebug -PreactNativeArchitectures=x86_64`.

## Structure

```
app/                      Expo Router routes (thin shims)
  _layout.tsx             providers + auth gate + Stack
  login.tsx               email/phone + password sign-in
  (tabs)/                 role-based tabs + floating dock
src/
  composition/            role -> tabs, serverScreen wrapper
  core/                   api, auth, storage, network, theme, ui, version
  tenants/wayfarer/       api, state, features, navigation (the only tenant)
__tests__/                mapper/store/resolver tests
backend/                  Server Script sources, schema/doctype deploy scripts
docs/                     earlier architecture/plan notes
```

Layering is enforced by ESLint: `src/core` never imports tenants or
composition; the tenant imports only core and itself; composition is the only
tenant-aware layer. The server is authoritative for permissions; client role
gates are UX only.

## Sign-in and roles

Sign-in uses `POST /api/method/login` (form-encoded `usr`/`pwd`), which returns a
Frappe `sid` session cookie. The app stores the cookie in AsyncStorage and sends
it with every request. Roles come from the deployed `getCurrentUserRoles`
Server Script and drive the available tabs. Unknown or standard Frappe roles fall
back to the event team-member tab set.

- **Director / Administrator / Project Manager** — Home, Events, People, Finance
  (shown as Wallet when inactive), Inbox (Security hub) and Admin (Master data).
- **Finance** — Home, Finance, Admin.
- **HR Manager** — Home, People.
- **Security / Guard / Security Supervisor** — Security gate tab; supervisors
  also get the overview.
- **Casual** — My events, Claims, Pay.
- **Default / Employee** — Home, Events, Claims.

Optional fingerprint/face unlock stores the password only in
`expo-secure-store`; sign-out keeps the credential until “Forget this device” is
used. A password-change notice is shown to accounts still using their initial
phone-number password. Administrators and System Managers can impersonate
another user from Settings.

## What is in the app

- **Home** — revenue/profit/due hero, business KPIs (visitors on site, attendance
  today, open claims, people, open enquiries, pending breakages), Today on site
  event cards with milestone strips, Needs attention list, and an attendance
  people dialog. Non-event field roles get a simpler work home.
- **Events** — Events/Enquiries segmented hub, search and status filters, event
  cards with enquiry → quotation → sales order → event → invoice → paid
  milestones, event creation/editing (optionally from an enquiry), and event
  detail with P&L, invoice trail, linked enquiry, cost breakdown, team and
  claims. Crew and team leaders can be assigned from the event.
- **People** — Directory/Attendance hub, search and All/On event/No event
  filters, crew cards with photo/no-photo status and event assignment, casual
  profiles, crew registration/edit/photo flows, team leader tools, and Contacts
  (employees, suppliers, contractors, visitors, customers, event contacts) with
  call/SMS shortcuts.
- **Attendance** — daily overview by event, per-event crew marking with photo
  verification, Day/Night/Both shifts, attendance breakdown, and configurable
  day/night business hours in Master data.
- **Team and payroll** — event team terms (days, rate, role, shift), team leader
  assignment, event payroll calculation and crew wage payment.
- **Finance** — Finance hub with Sales (invoices, orders, quotations, receipts),
  Costs (expense claims, purchase orders, cost centres, payments, breakages) and
  Payments (period summary, date-range filter, money in/out ledger). Create
  invoices, orders, quotations, receipts, purchase orders, breakages, claims,
  customers, suppliers and items from the app; approve and pay claims, decide
  and charge breakages, and open payment/claim/breakage detail dialogs.
- **Security** — on-site overview with recent activity, gate log with check-out
  and tools-return confirmation, and a gate entry form per person type (visitor,
  casual, staff, company vehicle, contractor, supplier). Supports ID/visitor and
  number-plate lookup, delivery-note goods loading and gate confirmation, and
  inline supplier/contractor creation. Vehicle plans show the daily plan and let
  team leaders/managers confirm arrival, task completion and actual notes.
- **Master data** — items, customers, suppliers, vehicles, cost centres, event
  types, visit purposes, person types, tools declared, vehicle purposes and
  shift times, with search and add/edit forms.
- **Claims** — casuals file and track their own claims with milestones and paid
  details; managers see the claims book by event. Food/meal claims are restricted
  to crew marked present on the event.
- **Settings and admin** — profile, fingerprint unlock, password change, forget
  device, impersonation for administrators, sign-out, version/host footer, and
  banners for impersonation, password change and offline state.
- **Photos and updates** — crew, gate and breakage photos upload as multipart to
  Frappe; the app shows a brand loader/skeletons while loading and an offline
  banner when connectivity drops.

## Backend and deployment

Server Scripts, doctypes and schema customisations live under `backend/` and are
deployed from this repo using the deploy-only credentials in `.env.local`:

```bash
set -a; . ./.env.local; set +a
python3 backend/deploy_gate_log.py          # Gate Log DocType + Security role
python3 backend/deploy_server_scripts.py    # Server Script APIs
python3 backend/deploy_wayfarer_schema.py   # event/gate/people/buying fields
```

Additional schema deploy scripts cover costs, master data, shifts, people,
breakage and vehicle plans. Server Scripts of type API are upserted by
`deploy_server_scripts.py`; the app never uses an Administrator key. The Gate Log
DocType and Security role must be created with `deploy_gate_log.py` — Server
Scripts do not create doctypes.

`backend/create_test_accounts.py` idempotently provisions the Casual and
Security role profiles plus test users and never deletes users or roles.
`backend/provision_casual_accounts.py` and
`backend/provision_project_managers.py` create app logins for existing staff.

Native modules (biometric authentication, camera/photo picker, secure storage)
require a new development or production APK after pulling native changes; JS-only
changes can be delivered over the air.
