# Wayfarer backend rules

Living document. The source of truth for how the Wayfarer mobile backend is built.
Update it with every backend change and append to the change log at the bottom.

Last updated: 2026-12-16

---

## 1. Decision and scope

- The backend API is built as **Server Scripts of type `API`** on the existing Wayfarer Frappe site. No new Frappe app unless this decision is changed explicitly.
- The mobile app (Expo) calls the API **directly** with the user's Frappe session cookie. There is no BFF, and no API key is used for app requests.
- **Auth follows the upande_packhouse mobile app**: the user signs in with `POST /api/method/login` (usr + pwd), Frappe returns a `sid` session cookie, and every app call is made as that user with the cookie. The native app keeps the cookie in AsyncStorage. The password is used once and is not stored.
- The **Administrator API key is deploy-only** (it creates/updates Server Scripts). It must never be used to serve app requests. It lives in `.env.local` (gitignored) and is read only by `backend/deploy_server_scripts.py`.
- The script is the only place business rules live. The app transports, normalizes and caches; it does not re-implement permissions or calculations.
- Phase order: read APIs → write APIs → accounts/roles → gate/security → payroll → receipts/rejection. Re-order only by explicit decision, recorded here.
- Known missing backend pieces (recorded here, not hidden): the remaining Wayfarer roles and staff user accounts, separate visitor/guard/contractor doctypes (Gate Log covers those person types), a receipt field on Expense Claim, a claim rejection state, a callable payroll run/pay API, and HTTPS on the site.

## 2. How an API Server Script works

- A Server Script with `script_type = "API"` and `api_method = "listEvents"` is callable at:

      POST /api/method/listEvents

- `api_method` is matched **exactly** against the path after `/api/method/` (case-sensitive). A bare name is required; dotted names are for Python methods in apps.
- The script body runs at module level. It **cannot use `return`**; it publishes its output by setting `frappe.flags.result`.
- Response envelope (verified live):

      {"message": {"result": <the value you set>}}

  The app unwraps `message.result`.
- Errors: `frappe.throw("human-safe message")` returns HTTP 417 with `exc_type` and `_server_messages` (a JSON-encoded string). The app normalizes both paths to one error shape.
- The script runs as the calling user (`frappe.session.user`). With the app's per-user session cookie that is the signed-in user; the Administrator API key is used only by the deploy script.
- `allow_guest` must stay `0` for every app endpoint.
- Set `enable_rate_limit` (and `rate_limit_count` / `rate_limit_seconds`) on creation and other expensive endpoints.
- The Server Script doctype validates with the `Script Manager` role. Administrator has it.
- Server Script updates clear the `server_script_map` cache automatically; no bench restart is needed.

## 3. Sandbox restrictions (verified 2026-12-01)

Verified against the live site's Frappe 17-dev response behaviour and a local Frappe v16 `safe_exec` sandbox. Re-check after a Frappe upgrade.

### Not available

- **No imports.** `import x` / `from x import y` fail. There is no `os`, `sys`, `subprocess`, `datetime`, `time`, `math`, `re`, `random`, `hashlib`, `base64`, `requests`, `urllib`, `logging`, `pandas`.
- **No `getattr`, `hasattr`, `map`, `filter`, `next`, `iter`, `type`, `open`, `eval`, `exec`, `compile`, `vars`, `dir`, `input`.
- **No class definitions** (they fail on `__metaclass__`). Use functions or flat code.
- **No `.format()` / `.format_map()`** on strings. Use f-strings, `%`, or concatenation.
- **No attribute access starting with `_`**, and no `format` / `format_map` attributes.
- **No regex.** Use string methods or SQL `LIKE`.
- **`frappe.db.sql` is read-only.** `SELECT`, `EXPLAIN` and MariaDB CTEs are allowed; `INSERT`, `UPDATE`, `DELETE`, `ALTER` raise `PermissionError: Read-Only queries are allowed`.
- **No raw network calls** except `frappe.make_get_request` / `make_post_request` / `make_put_request` / `make_patch_request` / `make_delete_request` (SSRF-guarded: plain http(s) to globally routable hosts only, no internal addresses). Do not use it unless a feature needs it.

### Available and useful

- `frappe` namespace: `get_doc`, `get_all`, `get_list`, `get_cached_doc`, `get_last_doc`, `get_meta`, `new_doc`, `copy_doc`, `get_mapped_doc`, `rename_doc`, `delete_doc`, `sendmail`, `get_print`, `attach_print`, `enqueue`, `call`, `throw`, `msgprint`, `log_error`, `form_dict`, `args`, `flags`, `session.user`, `user`, `full_name`, `response`, `get_system_settings`, `render_template`.
- `frappe.db`: `get_list`, `get_all`, `get_value`, `set_value`, `get_single_value`, `get_default`, `exists`, `count`, `escape`, `sql` (read-only), `commit`, `rollback`, `add_index` (use only in reviewed setup scripts).
- `frappe.utils` (whitelisted subset): `now_datetime`, `nowdate`, `today`, `getdate`, `get_datetime`, `add_days`, `add_months`, `date_diff`, `time_diff`, `flt`, `cint`, `cstr`, `rounded`, `fmt_money`, `format_date`, `get_url`, `escape_html`, `strip_html`, `generate_hash`, `sha256_hash`, `parse_json`, etc. Use these instead of the missing modules.
- `json.loads` / `json.dumps`, `orjson.loads` / `orjson.dumps`.
- Builtins: `abs`, `all`, `any`, `bool`, `bytes`, `callable`, `chr`, `complex`, `dict`, `divmod`, `enumerate`, `float`, `hash`, `hex`, `id`, `int`, `isinstance`, `issubclass`, `len`, `list`, `max`, `min`, `oct`, `ord`, `pow`, `range`, `repr`, `round`, `set`, `setattr`, `slice`, `sorted`, `str`, `sum`, `tuple`, `zip`, plus the usual exception classes.
- F-strings, list/dict comprehensions, `try/except`, `for`/`while`, functions, nested functions and `lambda` all work.
- Writes: `frappe.get_doc({...}).insert()`, `frappe.get_doc("DocType", name).save()/.submit()/.cancel()`, `frappe.db.set_value(...)`, `frappe.delete_doc(...)`.
- `print()` exists but writes to the Frappe error log. Do not leave it in production paths.

### Response rules

- Set **only** `frappe.flags.result`. `frappe.flags` is a fresh dict per execution and the whole dict is returned, so any other flag you set leaks into the response.
- Do not `return` at top level. Do not use `frappe.response` and `flags.result` in the same script; pick `flags.result`.
- `frappe.throw("...")` is the only error mechanism. Do not return error objects as success.

## 4. Naming

- `api_method` is **lowerCamelCase and describes what the method does**: `healthCheck`, `listEvents`, `getEvent`, `saveAttendance`, `approveClaim`.
- No prefix. No underscores, dots, hyphens, spaces or uppercase first letter. Regex: `^[a-z][a-zA-Z0-9]*$`.
- Names are global: the Server Script `_api` map is keyed only by `api_method`, so every name must be unique. Prefer specific names (`listEventClaims`, not `list`).
- **Never shadow an existing method.** A Server Script API takes precedence over a whitelisted Python method with the same bare name. Check first: `POST /api/method/<name>`; if it already answers, choose a more specific name. `ping` shadows `frappe.ping` (which returns “pong”), so the health endpoint is `healthCheck`.
- The Server Script document name is **identical** to `api_method`. One script, one method, one name.
- JSON keys sent to the app are also lowerCamelCase. Map Frappe's snake_case field names at the API boundary; never leak `custom_project`, `total_sanctioned_amount`, etc. as-is unless the prototype uses them.
- Do not rename a deployed `api_method`. Add a new method and retire the old one.
- Frappe doctype and field names stay snake_case internally.

## 5. Performance

Hard budget, not a wish list:

- **≤ 5 queries per endpoint, independent of the number of rows returned.** Lists: 2–3 (main query + batched related maps). Detail: ≤ 6.
- **No N+1.** Never call `frappe.get_doc`, `frappe.db.get_value` or `frappe.get_all` inside a loop over records. Prefetch related rows with one `IN` query and build a dict.
- **Never `fields=["*"]`.** Select explicit fields. Exclude long text, HTML and child blobs unless the screen needs them.
- **Always paginate.** `limit` default 50, hard max 200. Return `hasMore` and `nextOffset`. For large lists use keyset pagination (`after=<id>`), not deep `OFFSET`.
- **Count with `frappe.db.count` or `SELECT COUNT(*)`.** Never fetch rows to count them.
- **Dashboards: one aggregate SQL.** Do not loop over events to compute totals. Reuse the SQL of the six existing reports where it is the read model; if you copy it, keep it in one script and note the source.
- **Use `frappe.db.exists` for existence checks.**
- **Batch writes.** Prefetch existing keys in one query, validate in memory, then write. A loop of `.insert()` is acceptable only when hooks are required and the batch is small. There is no bulk insert in the sandbox; keep write batches small and return a job id for large ones.
- **Indexes:** `project`, `employee`, `parent`, `custom_project`, `attendance_date`, `posting_date`. Run `EXPLAIN` in development for any new heavy query. Add indexes only through a reviewed setup script, never ad hoc.
- **Long operations** (payroll run, pay crew, bulk mail, exports) go through `frappe.enqueue(...)` and return a job id with a poll endpoint. Do not hold an HTTP request open.
- **Targets:** reads p95 < 500 ms at current data sizes; writes p95 < 2 s; jobs report progress separately.
- Avoid `frappe.get_doc` when `frappe.get_all` with fields is enough. Avoid `.as_dict()` on large documents.
- Reuse values already fetched in the request. Do not repeat identical queries.

### Query patterns

Bad (N+1):

    events = frappe.get_all("Project", fields=["name"])
    for e in events:
        e["crew"] = frappe.get_all("Event Crew Member", filters={"parent": e["name"]})

Good (one query for the page, one batched query for the children):

    events = frappe.get_all("Project", fields=["name", "project_name"], limit=50)
    names = [e["name"] for e in events]
    crew = frappe.get_all("Event Crew Member", filters={"parent": ["in", names]}, fields=["parent", "employee", "role", "days", "rate", "amount"])
    by_parent = {}
    for c in crew:
        by_parent.setdefault(c["parent"], []).append(c)

## 6. API conventions

- **Input:** read from `frappe.form_dict` (JSON body is parsed there). Validate type, required fields, ranges and string lengths. Trim strings. Reject oversized arrays/strings. Never trust a client-supplied user, role, employee id or company.
- **Success:**

      frappe.flags.result = {"ok": True, "data": ..., "meta": {...}}

  `meta` carries pagination (`total`, `hasMore`, `nextOffset`), server time and anything else the app needs. Keep `data` in the shape the screen needs; no raw Frappe documents with internal fields.
- **Errors:** `frappe.throw("...")`. The app maps `exc_type` to an app error and shows the message. Do not include stack traces, SQL, file paths or internal ids in user messages.
- **Dates:** `YYYY-MM-DD` strings. Datetimes: ISO 8601 with timezone. **Money:** numbers in KES, not formatted strings. **IDs:** Frappe names (`PROJ-0013`, `HR-EMP-00041`).
- **Nulls:** explicit `null`; do not omit keys.
- **Idempotency:** any write that can be retried (attendance save, claim submit, book-in) accepts an idempotency key or checks for an existing record and returns it. Document the rule in the endpoint's script comment.
- **No breaking changes.** Add fields and endpoints; do not repurpose existing keys.

## 7. Auth, roles and safety (packhouse pattern)

### What the packhouse app does (studied 2026-12-01)

- Sign-in is `POST {site}/api/method/login` with form-encoded `usr` + `pwd`. Frappe replies with a `Set-Cookie` header containing `sid`; the app stores the whole cookie string in AsyncStorage and sends `Cookie: sid=…` on every request. No API key, no bearer token.
- After login it calls `upande_packhouse.mobile.api.getCurrentUserRoles` to get `user`, `full_name` and `roles`, and caches the roles. It also reads the real `full_name` from the User doctype because the login body's `full_name` is often blank.
- Session state is "a cookie is stored"; on launch it hydrates and gates login → biometric lock → home. Sign-out drops the cookie and roles; "forget device" wipes everything.
- Biometric unlock is a convenience wrapper: the password is stored in plain AsyncStorage, the OS prompt is shown, and the stored email/password are replayed to `/api/method/login` to refresh the cookie. It is not a separate token.
- It supports multiple Frappe instances (server URL picker, known instances, clear server-scoped data on switch). Errors parse Frappe `_server_messages` (double-encoded JSON), strip HTML, and map 503 `SessionStopped`.
- Weaknesses not to copy: plain-text password storage, roles fetched but never enforced by any screen, and most backend endpoints use `ignore_permissions`. The Expo app does not store the password; the native session cookie lives in AsyncStorage (the packhouse pattern, accepted for this native field app), and endpoint role checks are still to be added.

### What Wayfarer does

- The Expo app signs in with `POST {site}/api/method/login` (form-encoded `usr`/`pwd`). Frappe returns a `sid` cookie; the app stores the whole `Set-Cookie` line in AsyncStorage and sends it as `Cookie` on every request. The password is used once and is not stored.
- After login it calls `getCurrentUserRoles` for `user`, `fullName` and `roles`. The login body's `full_name` is often blank, so the endpoint's `fullName` (with a User doctype `frappe.client.get_value` fallback) is used.
- Session state is "a cookie is stored". Hydration gates login → role tabs. Sign-out calls `/api/method/logout` best-effort, then drops the cookie and roles. Biometric unlock is optional: More → Fingerprint unlock asks for the current password once, verifies it with `frappe.core.doctype.user.user.verify_password` (session user only), stores it in the OS keychain/keystore via SecureStore, and locks the app on launch. The password is never in AsyncStorage, the app logs, or the bundle.
- One site, not many: the site URL is `expo.extra.apiUrl` in `app.json` (`EXPO_PUBLIC_API_URL` overrides it for a dev run). There is no instance picker.
- No silent re-auth: an expired session returns the user to login. A 401 signs the user out; a 403 first asks `healthCheck` whether the cookie still names a signed-in user, so a genuine permission refusal is not mistaken for an expired session.
- CSRF: the login-created session has no `csrf_token`, so Frappe's check is skipped, as in the packhouse app. If a CSRF token ever appears, add `X-Frappe-CSRF-Token` to the app's requests.

### Safety rules

- Server Scripts run as the session user. Frappe permissions apply only when the script asks for them: `frappe.get_list` is permission-aware; `frappe.get_all` and `frappe.db.sql` bypass permissions. **Every endpoint must enforce its own role/capability check** before using the latter.
- Current site reality: 3 users, 724 casual Employees with no `user_id`. `Director` and `Security` roles exist (Security was added to the Director Role Profile); the other Wayfarer roles still need creating. Phone sign-in and first-login reset are not provisioned.
- Enquiries and casuals are read as `Director` (or Administrator/System Manager); the app only shows those tabs to the Director/admin role families. Approval and eAttendance are Director-only in the app. Gate logging is for `Security`, `Guard`, `Security Supervisor` and the Director desk.
- Never accept `role`, `user` or `employee` from a request body as authority; resolve them from `frappe.session.user` / `Has Role` / the Employee link.
- Secrets: only `EXPO_PUBLIC_API_URL` may be public. The Administrator key is deploy-only, never exposed in the app. `.env.local` is gitignored. The site is currently HTTP; enable HTTPS before any real staff use.
- No destructive operation (delete, cancel, submit payroll, pay crew) runs without an explicit confirmation in the app and, where relevant, an idempotency guard.

## 8. Standard endpoint checklist

Before deploying a new API script:

- [ ] `api_method` is lowerCamelCase and describes the action; equals the document name; no prefix, `_`, `.` or `-`; unique on the site; does not shadow an existing `/api/method/<name>`.
- [ ] No imports, `getattr`, `hasattr`, `map`, `filter`, `next`, `iter`, `type`, `open`, classes, `.format()`, regex or writes through `frappe.db.sql`.
- [ ] Uses `frappe.utils` for dates, numbers, hashing, escaping.
- [ ] ≤ 5 queries, independent of row count; explicit fields; pagination; no N+1.
- [ ] Sets only `frappe.flags.result`; `ok`/`data`/`meta` envelope.
- [ ] Validates every input; `frappe.throw` for user-safe errors.
- [ ] Authorisation is explicit (role/capability/owner check).
- [ ] Tested: success, empty, bad input, unauthorised, large page; `EXPLAIN` checked for slow reads.
- [ ] Script source committed in the repo; site updated from the repo, not edited only in the desk.
- [ ] This file and its change log updated.

## 9. How scripts are stored and deployed

- The repo is the source of truth. Planned layout:

      backend/serverScripts/<apiMethod>.py

- Each file is the exact `script` body. Deploy with a small upsert script that uses the server-held credentials to `POST` or `PATCH` `/api/resource/Server Script` with:

      script_type: "API", api_method, script, disabled: 0, allow_guest: 0

- Never hand-edit only in the desk. If a desk edit was made, copy it back to the repo before the next deploy.
- After a change, call the endpoint and check the response, the number of queries and the error path. Check Frappe's Error Log for tracebacks.
- Keep one script per endpoint. Use `run_script("<otherScript>")` for shared logic rather than copying.

### Deployed endpoints (2026-12-02)

| Method | What it does | Queries | Notes |
|---|---|---|---|
| `healthCheck` | Session and auth health check | 1 | `frappe.get_fullname` reads the User once and caches it for the request. No business data. |
| `listEvents` | Paginated event list with order value, invoiced, received, revenue, costs, profit, margin, crew count and claim total | 4 | One page query (`limit + 1` for `hasMore`); one sales/invoice union for the page; one GL aggregate for the page; one crew aggregate for the page. Excludes `Cancelled` when status is `All`. Max 200 rows. |
| `getEvent` | One event with money breakdown, crew, attendance days, claims, location, contact and max casuals/days | 6 | Event row, sales aggregate, GL breakdown, crew, claims (capped at 100), attendance aggregate. Includes the custom event contact/limits used by the app's contact card and edit form. No journey/documents yet. |
| `getCurrentUserRoles` | `user`, `fullName`, `roles` for the session | 2 | `Has Role` for the user + `frappe.get_fullname` (cached per request). No business data. |
| `listEnquiries` | Paginated `Event Enquiry` list with estimated value from its cost lines and links to quotation / sales order / project | 2 | One page query (`limit + 1`) and one batched cost-line aggregate. Field selection is built from the doctype meta, so a missing optional field returns `null` instead of failing. |
| `getEnquiry` | One enquiry with its cost lines | 2–3 | Enquiry row + cost lines (`Event Enquiry Cost`). Total is the sum of the lines. |
| `listCasuals` | `Employee` rows with `employment_type = Casual`, grouped `all` / `withEvent` / `noEvent`, with the current crew assignment (role, days, rate, amount) and attendance summary | 4 | Page SQL with `EXISTS`/`NOT EXISTS` on `Event Crew Member`; batched crew rows; projects for those rows; one `Attendance` aggregate by employee and event. |
| `getCasual` | One casual with every crew assignment and attendance history (with the event attended) | 4 | Employee + crew rows + projects (crew/attendance union) + up to 200 attendance rows. |
| `approveClaim` | Director approval of an `Expense Claim`: sanctions the full claimed amount (where not already set) and submits the claim | 3–4 | Director/Administrator only. Idempotent: a submitted, approved claim returns `alreadyApproved: true` without posting again; cancelled/rejected claims are refused. |
| `listGateLogs` | Paginated `Gate Log` entries, filterable by `direction` (`All`/`In`/`Out`) and a server-side search across person, company, supplier, event, vehicle and ID; each `In` row carries `checkedOut` | 2 | Gate/security and Director/Administrator roles. A second batched lookup finds checkout `Out` rows by their `checkout-<in name>` client id. |
| `saveGateLog` | Records a gate entry for Visitor, Casual, Staff, Company Vehicle, Contractor or Supplier; resolves employee/supplier/vehicle/delivery names and stores the person-type fields | ~8 | Gate/security and Director/Administrator roles. Validates employee employment type (Casual vs Staff), Contractor suppliers in the Contractor group, configurable purposes/services/activities/payment modes, visitor ID/phone/host, company-vehicle destination/mileage, and required supplier fields. Idempotent by `client_id`; retries return the existing entry. The app uses it for arrivals and for a one-tap checkout that copies the open visit with `client_id = checkout-<in id>`. |
| `searchGateLinks` | Link picker for Supplier, Employee, Purchase Order, Delivery Note, Project and Vehicle | 1 | Allow-listed doctypes only; no arbitrary resource browsing. Employee searches are active-only and filter Casual vs Staff; Supplier searches can filter Contractor vs Supplier. |
| `getEventAttendance` | Event crew for one day with each person's existing Attendance status, plus present/half/absent/unmarked counts and any other-event conflict | 4 | Director/Administrator and HR Manager. Attendance is read for the crew's employee ids and date; `conflictProject` flags a person already marked on a different event that day. |
| `getAttendanceOverview` | Every event running on a date (or with attendance already recorded), with crew size, present/half/absent/unmarked counts, completion and live flags, plus day totals | 3 | Director/Administrator and HR Manager. One event query, one batched crew query and one batched attendance query; events without crew are omitted. |
| `saveAttendance` | Marks event crew Present / Half Day / Absent, creating or updating and submitting `Attendance` rows with `custom_project` set | 4–5 + writes | Director/Administrator and HR Manager. One attendance per person/day; a submitted status change cancels and re-submits. Re-validates every employee against the event crew before writing. |
| `getHomeStats` | Director dashboard summary: enquiries (total, open, linked quotation/order/project, estimated value), casuals (total, on an event, unassigned), attendance today (present/half/absent/marked/unmarked/crew), and gate today (in/out/total/on site) | 6–7 | Director/Administrator only. Each aggregate is guarded by doctype/meta checks so a site without the optional fields or Gate Log still answers. The app loads it when the Home tab regains focus and on pull-to-refresh. |
| `getMyAssignments` | The signed-in employee's crew assignments: event, status, dates, venue, role, days, rate, amount and attendance summary | 4 | Resolves the Employee by `user_id = session.user`; no employee id is accepted from the client. Used by the Casual My events tab. |
| `getClaimOptions` | The signed-in employee's assigned event projects and the available `Expense Claim Type` rows | 3 | Linked Employee only. Used by the casual New claim form to prevent claims against an unassigned event. |
| `listMyClaims` | The signed-in employee's Expense Claims with project name, claimed/sanctioned/reimbursed amounts and approval state | 2–3 | Linked Employee only; no employee id is accepted from the client. |
| `createExpenseClaim` | Creates a draft `Expense Claim` for the signed-in employee against one of their assigned projects | 4–6 + write | Requires an Employee link and a crew row on the project. The selected project is mandatory and is written to both the Expense Claim and its expense line. Validates expense type, positive amount, non-future date and caps description/amount. Creates a draft for Director approval; it does not approve or pay it. |
| `createCasual` | Creates a new Active Casual `Employee` with phone, ID number, location, next of kin and NOK phone; optionally creates a System User login | 2–5 + writes | Director/Administrator/HR Manager/HR User. With `create_user=1`, requires a unique email and a strong password, creates the User with the Casual role profile/roles, and links `user_id` on the Employee. Without it, the Employee is created without a login (an existing User with that email is linked if present). The endpoint enforces the strong-password fallback because Server Script user creation bypasses the site's password validator. |
| `createEvent` | Creates a new Open `Project` event with name, company, dates, location, event contact/phone and max casuals/days, optionally from an unlinked `Event Enquiry` | 2–4 + write | Director/Administrator/Project Manager/Event Manager. When `enquiry` is supplied, the Project links `event_enquiry`, copies the customer and falls back to the enquiry name/date, and the enquiry's `project` link is set back to the new event. Linked enquiries are rejected. |
| `createEnquiry` | Creates a new `Event Enquiry` with New status, customer name, phone, event type, guests and event date | 2 + write | Director/Administrator/Project Manager/Event Manager. Cost lines and quoting remain in the desk. |
| `updateEvent` | Updates an event's name, dates, location, contact/phone and max casuals/days | 2 + write | Director/Administrator/Project Manager/Event Manager. Only the app-editable fields are touched; status, crew and enquiry links remain unchanged. |
| `getGateOptions` | Lists enabled `Gate Purpose`, `Gate Contractor Service`, `Gate Supplier Activity` and `Gate Payment Mode` records | 4 | Gate/security and Director/Administrator roles. Used to populate the gate form dropdowns. |
| `createGateOption` | Adds a configurable gate option record (purpose, contractor service, supplier activity or payment mode) | 1 + write | Gate/security and Director/Administrator roles. The option type is allow-listed; duplicates return the existing value. |
| `listContacts` | Shared contact directory: employees, supplier/contractor contacts, visitors, enquiry customers and event contacts | 2–5 | Director/Administrator, project/event managers and HR Manager. Filters by category and optional search; only contacts with a phone or email are returned. Call/SMS actions happen in the app. |

Sources: `backend/serverScripts/<method>.py`.
Deploy: `set -a; . ./.env.local; set +a; python3 backend/deploy_server_scripts.py [method ...]`.
Without method names it upserts every script; name the new ones to leave existing endpoints untouched.

### Field-app schema deployment

`backend/deploy_wayfarer_schema.py` is the idempotent schema extension for the
field workflows. Run it after `deploy_gate_log.py`:

- Adds Project fields: `custom_event_contact`, `custom_event_contact_phone`,
  `custom_max_casuals`, `custom_max_days`.
- Adds Employee fields: `custom_id_number`, `custom_location`,
  `custom_next_of_kin`, `custom_next_of_kin_phone`.
- Adds Supplier contact fields: `custom_contact_person`,
  `custom_contact_phone`, `custom_contact_email`, `custom_location`.
- Adds Gate Log fields: `employee`/`employee_name`, `visit_purpose`,
  `contractor_service`, `supplier_activity`, `payment_mode`, `driver_name`,
  `vehicle_registration`, `destination`, `mileage`.
- Creates the option doctypes `Gate Purpose`, `Gate Contractor Service`,
  `Gate Supplier Activity` and `Gate Payment Mode`, seeds the requested defaults,
  and exposes them in the workspace.
- Creates the `Contractor` Supplier Group.
- Adds Event Desk / Gate Desk / People / Buying & Logistics link cards to the
  `Events` workspace (module Wayfarer Events), preserving the existing shortcuts
  and content. The workspace can be divided further by adding Card Break links.

### Test accounts and role profiles

`backend/create_test_accounts.py` is the idempotent provisioning script for the
two app test accounts. It never deletes users or roles and leaves existing test
data in place on rerun.

- `casual@wayfarer.co.ke` — Role Profile `Casual` (roles `Casual`, `Employee`),
  linked Employee `HR-EMP-00725` and a crew row on the example event
  `PROJ-0008` (Wanjiru Baby Shower Example). It can see My events, file draft
  claims, confirm the claim in My claims, and uses the Casual tab profile.
- `security@wayfarer.co.ke` — Role Profile `Security` (role `Security`). It sees
  Gate log + More; gate writes and the Supplier/Purchase Order/Delivery
  Note/Project/Vehicle link search are open to it. The live site currently has
  no Purchase Order or Delivery Note records, so those pickers return empty
  until records exist.
- Passwords are supplied via `WAYFARER_TEST_CASUAL_PASSWORD` and
  `WAYFARER_TEST_SECURITY_PASSWORD`; they are never stored in the repo or
  printed. The requested test passwords are below Frappe's common-password
  policy, so the script accepts
  `WAYFARER_TEST_ALLOW_WEAK_PASSWORDS=1` to disable the policy only while
  writing the users, then restores `enable_password_policy` and
  `minimum_password_score` exactly.
- **Do not delete these users or their role profiles.** The owner uses them for
  ongoing app tests.
- Live checks in the script: both logins, `getCurrentUserRoles`,
  `getMyAssignments`, `getClaimOptions`, `listMyClaims` for the casual, and
  `getCurrentUserRoles` + `listGateLogs` for security.

### Gate Log doctype and Security role

- `backend/doctypes/gateLog.json` + `backend/deploy_gate_log.py` create the
  `Gate Log` DocType and the `Security` role through the REST API, because Server
  Scripts cannot create doctypes safely. The script is idempotent and leaves an
  existing DocType unchanged.
- Gate Log fields: `gate_time`, `direction`, `person_type`, `person_name`,
  `company`, `phone`, `id_number`, `supplier`/`supplier_name`,
  `purchase_order`, `vehicle`/`vehicle_no`, `delivery_note`/`delivery_note_name`,
  `project`/`project_name`, `purpose`, `items`, `notes`, `security_officer`,
  `client_id`. The naming series is `GATE-.YYYY.-.#####`.
- The `Security` role has read/write/create on Gate Log. The script also adds
  `Security` to the Frappe Role Profile named `Director` (the app's Director
  profile already reaches the gate and eAttendance screens).
- Security users in the app see only the Gate log and More tabs.

The Next.js BFF (auth route handlers and the `/api/backend` proxy) was removed when the root was replaced by Expo. The app calls the deployed Server Script APIs directly with the session cookie; the methods it may call are the deployed scripts listed above.

Role checks: enquiry endpoints accept `Administrator`, `System Manager`,
`Director`, `Wayfarer Director`, `Projects Manager`, `Projects User`,
`Event Manager` and `Wayfarer Event Manager`. Casual directory and creation
endpoints add `HR Manager`/`HR User`; attendance adds `HR Manager`. Claim
approval stays Director/Administrator. The gate endpoints accept
`Security`, `Guard` and `Security Supervisor`. Anything else gets
"Not permitted". The app maps `Director` to the full profile, `Security` to the
gate-only profile, `HR Manager` to the HR profile (casuals + attendance),
`Projects Manager`/`Projects User` to the event-manager profile, and
`Guard`/`Security Supervisor` to their field profiles. The Casual/Employee
profile sees only its own assignments and claims.

Live timings on 2026-12-02: `listEvents` ~0.50 s, `getEvent` ~0.49 s,
`listEnquiries` ~0.58 s, `getEnquiry` ~0.69 s, `listCasuals` ~0.6–0.7 s,
`getCasual` ~0.64 s; the gate and attendance endpoints answered under 1 s in the
smoke tests. The `approveClaim` submit path was deliberately not exercised on a
real draft claim; its idempotent submitted-claim path was verified live. The
attendance write path was tested end to end and the test Attendance row was
cancelled and deleted. Role checks in `listEvents`/`getEvent` are still to be
added.

### People, accounts and team leaders (2026-12-16)

`backend/deploy_people_schema.py` is the idempotent Stream 1 schema script:
creates the `Permanent` Employment Type (Employee.employment_type is a Link),
adds `Event Crew Member.is_team_leader` (Check) and
`User.custom_must_change_password` (Check), and enables
`System Settings.allow_login_using_user_name` so casuals can sign in with their
phone number as the username.

- **Projects Manager is the app's admin.** The app maps Frappe `Projects
  Manager`/`Projects User` (and legacy Event Manager names) to the Project
  Manager profile before Finance/HR. Project Manager endpoints now also include
  `approveClaim`, `getHomeStats`, `getAttendanceOverview`, `getEventAttendance`,
  `saveAttendance`, `listCasuals`, `getCasual`, and the new people endpoints.
- **Phone accounts.** New casuals get a User with username `2547XXXXXXXX`,
  email `2547XXXXXXXX@wayfarer.co.ke`, initial password `2547XXXXXXXX` and
  `custom_must_change_password = 1`; `backend/provision_casual_accounts.py`
  bulk-provisions existing casuals (idempotent; malformed/missing phones are
  skipped and reported). The app normalises Kenyan phone input and the initial
  phone password before `/api/method/login`. Frappe throttles User creation to
  60/minute; the provisioning script retries after the window.
- **Endpoints added:** `findCrewById` (duplicate Kenyan ID lookup with existing
  photo, 7–8 digits), `registerCrewMember` (PM/HR or the event's team leader;
  name ≥2 words, phone, ID, photo, event; defaults gender "Prefer not to say",
  DOB 1900-01-01, joining today, company; creates Employee + User + crew row),
  `getCrewProfile`, `updateCrewProfile` (name/phone/ID/photo; duplicate ID and
  phone checks; creates a missing login; keeps the phone password in sync while
  the change prompt is armed), `resetCrewPassword` (sets password to phone and
  re-arms the prompt), `getEventTeam` (manager or the event's team leader; strips
  rate/amount for team leaders), `addEventCrew` (team leader can add Casual crew
  only) and `updateEventCrew` (Project Manager only: days, rate, role, single
  team leader flag). `ackPasswordChanged` clears the must-change flag.
- **Photos.** `Employee.image` stores the uploaded file URL; team leaders and
  managers can capture/replace photos in the app. `saveAttendance` refuses to
  mark any employee without a photo. `getEvent`/`getEventAttendance`/
  `getEventTeam`/`listCasuals`/`getCasual` return photo, employment type,
  team-leader and account flags.
- **Names.** Person names require at least two words; `listCasuals` returns
  Casual and Permanent people (optional `type=all|casual|permanent` and `q`
  search).

## 10. Known gaps and open items

- Casuals added in the app can optionally get a login in the same form; if the account option is left off, an Employee is created without a User and a login can be provisioned separately. Staff gate search currently has no active non-casual Employee records on this site.
- Enquiries can be created in the app with basic fields; cost lines, quoting and ordering still use the desk scripts. Claim rejection is not offered from the app.
- No standalone Project Manager/HR test accounts are provisioned by the test-account script; existing HR Manager/Projects Manager role accounts map to the HR/event-manager profiles.
- Gate Log exists and records visitor/supplier/contractor/staff/casual/company-vehicle entries with Supplier, Purchase Order, Delivery Note, Project and Vehicle links. Separate Visitor/Guard/Contractor doctypes do not exist; those person types are values on Gate Log. Standard `Vehicle` exists but is empty.
- Attendance can now be marked from the app for event crew (`getEventAttendance` / `saveAttendance`); the event detail still shows the attendance summary.
- Receipt attachment field on Expense Claim Detail (or a File-based convention).
- Claim rejection state (ERPNext has Draft/Unpaid/Paid, no Rejected).
- Server-side payroll run/pay (currently only in the desk client script `WFE Event Project`).
- The live site currently has no active non-casual Employees, so the Staff gate
  search is empty until HR/desk creates a staff Employee. It also has no Vehicle,
  Purchase Order, Delivery Note or Contractor-supplier records yet; the pickers
  are wired and will populate when those records exist.
- HTTPS on the site before any non-demo use.
- Gate Log was created through the API once by `backend/deploy_gate_log.py`; future schema changes use the same script, not the desk only.

## 11. Change log

- **2026-12-01** — Created. Decision: Server Scripts of type API, lowerCamelCase methods named after what they do (no prefix), no new Frappe app for now. Sandbox restrictions verified empirically; performance budget and response/error envelopes fixed; security caveat recorded (the Administrator key is deploy-only, demo-only).
- **2026-12-01** — Naming correction: no `wfe` prefix; method names describe the action (`healthCheck`, `listEvents`, `getEvent`).
- **2026-12-01** — First slice deployed and tested: `healthCheck`, `listEvents`, `getEvent`. Sources in `backend/serverScripts/`, deployed with `backend/deploy_server_scripts.py`. Query counts 1 / 4 / 6; live timings ~0.50 s / ~0.49 s. `healthCheck` uses `frappe.get_fullname`. No role checks yet; Administrator key is demo-only.
- **2026-12-01** — Renamed `ping` to `healthCheck`: `ping` shadows the standard `frappe.ping` (`{"message":"pong"}`), which monitoring may rely on. Leave standard methods alone.
- **2026-12-01** — Auth follows the upande_packhouse mobile pattern. Added `getCurrentUserRoles` (Server Script API). Per-user Frappe `sid`; the Administrator key is deploy-only. The successful session path still needs a real test login (a temporary user was not created because that write was not approved).
- **2026-12-01** — Mobile runtime replaced: the Next.js scaffold and its BFF were removed; an Expo SDK 58 app at the repo root signs in directly with the Frappe session cookie and calls `healthCheck`, `listEvents`, `getEvent` and `getCurrentUserRoles`. Backend scripts unchanged; the BFF description above is historical.
- **2026-12-02** — Director features: added `listEnquiries`, `getEnquiry`, `listCasuals`, `getCasual` and `approveClaim`. Enquiries read `Event Enquiry` + `Event Enquiry Cost`; casuals read `Employee` (employment_type Casual), `Event Crew Member` and `Attendance.custom_project`; approval sanctions and submits an `Expense Claim`. Role checks restricted to Director/Administrator/System Manager/Wayfarer Director. Live read timings 0.58–0.69 s; idempotent approval path verified; submit path not run against a real draft.
- **2026-12-02** — Security: created the `Security` role and `Gate Log` DocType (Supplier, Purchase Order, Delivery Note, Project and Vehicle links; `client_id` idempotency), added `Security` to the Director Role Profile, and deployed `listGateLogs`, `saveGateLog`, `searchGateLinks`, `getEventAttendance`, `saveAttendance`. Gate writes verified with a temporary entry (deleted); attendance save verified with a temporary row (cancelled and deleted). The app's Security profile sees Gate log + More only; the Director profile reaches the gate and eAttendance from More.
- **2026-12-02** — Dashboard stats: deployed `getHomeStats`, one Director/Administrator summary of enquiries, casuals, attendance today and gate activity. Verified live (enquiries 4/3 open, casuals 724 with 40 on events, attendance 0 marked of 2 crew today, gate 0). The Home dashboard shows the four cards only for roles with all four capabilities (Director/Administrator) and reloads them on focus and pull-to-refresh.
- **2026-12-02** — Enquiry-linked events, casual logins and project-linked claims: `createEvent` can start from an unlinked enquiry and links both sides; `createCasual` has an optional user-account path with email/password, Casual roles and Employee linking, enforcing a strong-password fallback; the claim form labels the project explicitly and `createExpenseClaim` writes the project to both the claim and expense line. Live-verified weak-password rejection, strong account creation/login, and enquiry/project linking with temporary records deleted.
- **2026-12-02** — Field-app schema and gate/contacts expansion: deployed the Project/Employee/Supplier/Gate Log custom fields, configurable gate-option doctypes with seed data, Contractor supplier group and Events workspace cards. Added `updateEvent`, `getGateOptions`, `createGateOption` and `listContacts`; expanded gate forms by person type and contacts by category with call/SMS shortcuts. Live-verified Visitor, Casual, Company Vehicle, Contractor and Supplier gate entries with temporary records (deleted); the site has no active staff Employees so the Staff search is empty. Also verified event create/edit contact fields, casual identity/NOK fields, option seeding, contact categories and workspace links. No users or roles were removed.
- **2026-12-02** — Role capabilities and test accounts: added `getMyAssignments`, `getClaimOptions`, `listMyClaims` and `createExpenseClaim` for Employee/Casual self-service; `createCasual` for HR; `createEvent` and `createEnquiry` for project managers. Extended enquiry reads to event/project managers, casual directory reads to HR, and attendance to HR Manager. Provisioned the `Casual` and `Security` Role Profiles and test users `casual@wayfarer.co.ke` / `security@wayfarer.co.ke` with linked Employee `HR-EMP-00725` assigned to `PROJ-0008`. Live-verified both logins, casual event list/claim creation (temporary draft deleted), security gate write (temporary entry deleted), gate link searches (Supplier/Project populated; no POs or Delivery Notes on the site), and event/enquiry/casual creation (temporary records deleted). Users and roles were left in place.
- **2026-12-02** — Attendance overview and mobile UX: added `getAttendanceOverview` (all events on a date with attendance counts) and extended `getEventAttendance` with `conflictProject`. The Attendance screen now opens on an all-events overview and drills into per-event marking with a **Mark all present** shortcut. Create actions moved to bottom-right FABs, list spacing clears the FAB, keyboard-aware screen footers/dialogs/sheets keep inputs visible, and dropdown/link search sheets dismiss on backdrop taps and clear their filters on close. Backend deployed; overview verified live against `PROJ-0014` (2 crew, 1 absent, 1 unmarked).
- **2026-12-02** — Live search and gate checkout: all search fields now filter on every keystroke; gate-log and link-picker searches are debounced and keep the previous rows visible while loading. Lists and detail screens reload on focus, so create/edit/approve transactions appear without pull-to-refresh. The gate form records arrivals only; `listGateLogs` returns `checkedOut` for open visits and the app records the exit from a single **Check out** action using the existing idempotent `saveGateLog` (`client_id = checkout-<in id>`). Checkout pairing verified with temporary Company Vehicle entries (In, Out, `checkedOut` true) and both records deleted.

- **2026-12-16** — Stream 1 (People, accounts, team leaders): deployed `deploy_people_schema.py` (Permanent Employment Type, `is_team_leader`, `custom_must_change_password`, username login); new endpoints `findCrewById`, `registerCrewMember`, `getCrewProfile`, `updateCrewProfile`, `resetCrewPassword`, `getEventTeam`, `addEventCrew`, `updateEventCrew`, `ackPasswordChanged`; extended `getCurrentUserRoles`, `getMyAssignments`, `getEvent`, `getEventAttendance`, `saveAttendance`, `getAttendanceOverview`, `approveClaim`, `getHomeStats`, `listCasuals`, `getCasual`. Live-verified phone login (`username` + phone password), must-change flag, duplicate ID blocking, profile edit and phone change, crew add/update/team-leader flag, and attendance with/without photo using temporary records (cleaned up). Bulk casual account provisioning started; 4 malformed/missing phone records are skipped pending profile fixes.

### Streams 2–4, sales and master data (2026-12-16)

**Stream 2 — gate identity.** `backend/deploy_gate_schema.py` is idempotent and
creates the `Vehicle Type` doctype (Car, Motorbike, Pickup, Lorry, Bus, Other),
`Plate Format` doctype (Kenyan new `LLLNNNL` KDA 123A, old `LLLNNN` KAA 123,
motorcycle `LLLNNNL`, special `PREFIX:CD,UN,GK,KDF`) and `Gate Log Item` child
table for declared tools, adds `Vehicle.custom_vehicle_type` and Gate Log
`id_type`, `visitor`, `vehicle_type`, `tools`, `duplicate_flag`. Rewritten
`saveGateLog` accepts vehicle type + plate (normalises plates, creates a Vehicle
with required defaults for a valid unknown plate), mandatory Kenyan ID for
non-employees, two-word names, itemised tools and requires `tools_returned` on
checkout when the arrival declared tools. `lookupPlate`, `lookupVisitor`,
`listGateLogs`, `getGateOptions` and `searchGateLinks` were extended; existing
casuals missing an ID/photo are allowed with a warning. Live-verified with
temporary Gate Logs/Visitor/Vehicle and cleaned up.

**Stream 3 — shifts and attendance.** `backend/deploy_shifts_schema.py` seeds
Shift Types Day 08:00–17:00 and Night 17:00–08:00, enables
`allow_multiple_shift_assignments`, adds `Event Crew Member.shift`
(Day/Night/Both, default Day) and `Expense Claim.custom_shift`,
`custom_attendance`, and seeds `Expense Claim Type.requires_attendance` on Food
and Meals. New endpoints: `getShiftSettings`/`updateShiftSettings` (PM and team
leaders; HH:MM validation and non-overlap check), `getAttendanceBreakdown`
(date range and event/category/shift filters). `saveAttendance` takes a Day or
Night `shift`, checks the crew member's assigned shift, requires a photo, marks
Attendance rows per shift and creates/extends a submitted `Shift Assignment`
for the employee/date/shift (`custom_project`). Live-verified with a temporary
employee/project: Day marking blocked for a Night-assigned crew member, Night
marking created Attendance `HR-ATT-2026-00066` and Shift Assignment
`HR-SHA-26-12-00001`, and all temporary records were removed. `updateEventCrew`
accepts shift, `getEventTeam`/`getEventAttendance`/`getAttendanceOverview`
return shift, employment type and team-leader fields. `createExpenseClaim`
requires Present/Half Day attendance on the event/date/shift for Food and Meals
(Both requires both shifts) and otherwise throws the message telling the user
to confirm with their team leader; other claim types keep crew validation.
`listMyClaims`/`getEvent` return `Awaiting payment`/`Paid` plus payment date,
reference and entry (via Payment Entry References). The live claim rule was
not exercised because every casual account with an Employee needs a photo and
new User creation is currently throttled; the script compiles and validates
input.

**Stream 4 — costs, breakages, payroll and payments.**
`backend/deploy_costs_schema.py` creates Salary Component `Breakages`
(Deduction, abbr BRK), the `Breakage` doctype (Internal/External, employee or
outsider, event, amount, description, photo, Pending→Approved/Partially
Deducted/Deducted/Rejected, salary slip/payroll entry links), `Journal Entry`
custom fields (`custom_payment_kind`, `custom_event`, `custom_amount`) and the
generic `OUTSOURCING` item. `Casual Daily Wage` Salary Structure is submitted
and cannot be edited through REST (`UpdateAfterSubmitError`); breakages are
therefore applied as an Additional Salary with
`overwrite_salary_structure_amount=1` during `runEventPayroll`, capped at wages
and carried forward FIFO. New endpoints: `listCostCenters`, `createCostCenter`,
`payExpenseClaim`, `listPayments` (Payment Entries + crew-wage Journal Entries,
direction/category/date filters), `getEventPayroll`, `runEventPayroll`,
`payCrewWages`, `listMyPayments`, `listAllClaims`, `listBreakages`,
`createBreakage`, `decideBreakage`, plus master-data `listSuppliers`,
`saveSupplier`, `listCustomers`, `saveCustomer`, `listItems`, `saveItem`,
`listPurchaseOrders`, `createPurchaseOrder`. Live-verified with temporary
records and cleaned up: cost centre creation, supplier save, PO creation/list
and cancellation/deletion, external breakage create/list/reject/delete, and
master-data reads. Validation-only calls confirmed `payExpenseClaim`,
`runEventPayroll`, `payCrewWages`, `createBreakage` compile and role/input
check; their accounting write paths were not run against live records.

**Sales and customer receipts.** New endpoints: `listQuotations`,
`createQuotation`, `listSalesOrders`, `createSalesOrder` (direct or from a
submitted quotation; quotation items are linked so the quotation becomes
`Ordered` and cannot be ordered twice), `listSalesInvoices`,
`createSalesInvoice` (direct or from an uninvoiced sales order; no stock
movement, `update_stock=0`), `listReceivables`, `listCustomerReceipts`,
`createCustomerReceipt` (Payment Entry Receive: against a chosen invoice or
FIFO across open invoices, remainder as customer advance; Money in on
`listPayments`). `listItems` accepts `sales_only=1` and exact `code=`.
Live-verified end-to-end with temporary customer/item/quotation/order/invoice/
receipts: quotation→order, order→invoice, auto-allocated and invoice-specific
receipts, receivable clearing, and double-order blocking. Accounting documents
that were submitted during that test were cancelled (Frappe blocks deletion of
cancelled accounting docs linked to GL Entries); the temporary customer/item
are disabled.

**Provisioning.** `backend/provision_casual_accounts.py` now calls the
Administrator-only `provisionCrewAccount` Server Script (one HTTP call per
employee, idempotent, links Employee.user_id). Frappe's
`throttle_user_creation` permits only 60 new Users per rolling 60 minutes and
Server Scripts cannot set the real `frappe.flags.in_import`; the helper does
not bypass that guard. At the time of writing 62 of 725 casual employees have
linked phone logins; 4 records have missing/malformed phones (HR-EMP-00418,
HR-EMP-00392, HR-EMP-00356, HR-EMP-00114). Remaining syncing needs either
waiting out the rolling hourly window (about 11 hours for 663 accounts), a
server-side throttle/config change or the sanctioned Data Import path.

### Master data, vehicle planning and customer breakages (2026-12-17)

- `backend/deploy_master_data_schema.py` creates the `Event Type`, `Gate Person Type`,
  `Gate Tool` and `Vehicle Plan Purpose` doctypes, seeds their current options,
  and links `Event Enquiry.event_type`, `Gate Log.person_type` and
  `Vehicle Plan.purpose` to those doctypes. `getGateOptions` returns `eventTypes`,
  `personTypes`, `tools` and `vehiclePurposes`; `createGateOption` accepts
  `event_type`, `person_type`, `tool` and `vehicle_purpose` kinds.
- `backend/deploy_vehicle_plan_schema.py` creates the `Vehicle Plan` doctype;
  `getVehiclePlans` lists a day's work-vehicle plans, vehicle choices and the
  configured `purposes` for management and gate roles; `saveVehiclePlan` lets
  management/security supervisors plan a vehicle for a date, optional event,
  driver, destination and purpose (validated against `Vehicle Plan Purpose`).
- Shift times (`Day`/`Night` `Shift Type`) are configured from the
  `Master data` tab (`Shift times`); `/shift-settings` remains for team leaders
  and HR who have no master-data tab.
- `backend/deploy_breakage_customer_schema.py` adds Customer to
  `Breakage.breakage_type`, adds `customer`, `customer_name`, `sales_invoice`
  and `Charged` status, and creates the `BREAKAGE-RECOVERY` sales item.
  `createBreakage` accepts Customer breakages; `chargeBreakage` approves-charged
  customer breakages into a submitted Sales Invoice and marks them `Charged`.
- Gate entries can now carry an optional Project link so item and vehicle
  movements are tied to an event.

**Impersonation.** The app's System Manager menu (`Settings → Impersonate user`)
uses Frappe's built-in `POST /api/method/frappe.core.doctype.user.user.impersonate`
with a reason, which switches the current Administrator session to a new session
for the chosen enabled user and sets the new `sid` cookie (audited via Activity
Log / Notification Log). `listImpersonationUsers` (new Server Script) returns
enabled System Users to System Managers only. The app stores the administrator's
cookie locally and restores it through "Return to admin" without a password. The
Administrator role remains the server-authorised impersonator; the menu is only
rendered when the signed-in account holds the `System Manager` role.

**Milestone trackers (2026-12-17).** `getEvent`, `listAllClaims` and
`listMyClaims` now include claim `createdAt`, `approvedBy` and payment
`modeOfPayment` (alongside payment date/reference) so the app's vertical
milestone tracker shows timestamps and payment details. `approveClaim` records
the approving user in `expense_approver` for new approvals. Trackers are used
for claims (Submitted → Approved → Awaiting payment → Paid), events (Enquiry →
Quotation → Sales order → Event → Invoiced → Paid), enquiries, and breakages.

**Item-linked breakages (2026-12-18).** `backend/deploy_breakage_item_schema.py`
adds `item`, `item_name`, `qty` and `rate` to `Breakage`. `createBreakage`
requires an existing enabled ERP `Item`, computes `amount = qty × rate` (rate
defaults to the item's `standard_rate`), and stores the item snapshot.
`listBreakages` returns item fields; `chargeBreakage` now invoices the actual
broken item with its quantity and rate (old records without an item still fall
back to `BREAKAGE-RECOVERY`). Payroll deductions continue to use `amount`.
