#!/usr/bin/env python3
"""Create (idempotently) the Casual and Security app test accounts.

This does not delete anything. It creates/updates:
  * Role "Casual" and Role Profiles "Casual" and "Security"
  * Users casual@wayfarer.co.ke and security@wayfarer.co.ke
  * A linked Casual Employee record and one crew assignment for the casual user

Passwords are read from the environment and are never printed:
    WAYFARER_TEST_CASUAL_PASSWORD
    WAYFARER_TEST_SECURITY_PASSWORD

Usage:
    set -a; . ./.env.local; set +a
    export WAYFARER_TEST_CASUAL_PASSWORD='...'
    export WAYFARER_TEST_SECURITY_PASSWORD='...'
    python3 backend/create_test_accounts.py
"""
import datetime
import http.cookiejar
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ["WAYFARER_API_URL"].rstrip("/")
AUTH = "token %s:%s" % (
    os.environ["WAYFARER_API_KEY"],
    os.environ["WAYFARER_API_SECRET"],
)
CASUAL_EMAIL = os.environ.get("WAYFARER_TEST_CASUAL_EMAIL", "casual@wayfarer.co.ke")
SECURITY_EMAIL = os.environ.get("WAYFARER_TEST_SECURITY_EMAIL", "security@wayfarer.co.ke")
CASUAL_PASSWORD = os.environ.get("WAYFARER_TEST_CASUAL_PASSWORD", "")
SECURITY_PASSWORD = os.environ.get("WAYFARER_TEST_SECURITY_PASSWORD", "")
COMPANY = os.environ.get("WAYFARER_TEST_COMPANY", "Warefarer Company Limited")
PROJECT = os.environ.get("WAYFARER_TEST_PROJECT", "PROJ-0008")
TODAY = datetime.date.today().isoformat()


def request(method, path, payload=None, opener=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        BASE + path,
        data=data,
        method=method,
        headers={
            "Authorization": AUTH,
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    )
    open_url = opener.open if opener else urllib.request.urlopen
    try:
        with open_url(req, timeout=60) as response:
            body = response.read().decode("utf-8")
            return response.status, json.loads(body) if body else {}
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8")
        try:
            parsed = json.loads(body) if body else {}
        except ValueError:
            parsed = {"raw": body[:500]}
        return error.code, parsed


def get_one(doctype, fields, filters):
    path = (
        "/api/resource/"
        + urllib.parse.quote(doctype)
        + "?fields="
        + urllib.parse.quote(json.dumps(fields))
        + "&filters="
        + urllib.parse.quote(json.dumps(filters))
        + "&limit_page_length=1"
    )
    status, body = request("GET", path)
    rows = body.get("data") or [] if status == 200 else []
    return rows[0] if rows else None


def ensure_role(role):
    path = "/api/resource/Role/" + urllib.parse.quote(role)
    status, body = request("GET", path)
    if status == 200:
        print("role exists:", role)
        return True
    if status != 404:
        print("! could not read role", role, status, str(body)[:300])
        return False
    status, body = request(
        "POST", "/api/resource/Role", {"role_name": role, "desk_access": 1}
    )
    if status >= 400:
        print("! failed to create role", role, status, str(body)[:300])
        return False
    print("created role:", role)
    return True


def ensure_role_profile(name, roles):
    path = "/api/resource/Role%20Profile/" + urllib.parse.quote(name)
    status, body = request("GET", path)
    if status == 404:
        payload = {
            "doctype": "Role Profile",
            "role_profile": name,
            "roles": [{"role": role} for role in roles],
        }
        status, body = request("POST", "/api/resource/Role%20Profile", payload)
        if status >= 400:
            print("! failed to create role profile", name, status, str(body)[:300])
            return False
        print("created role profile:", name, roles)
        return True
    if status != 200:
        print("! could not read role profile", name, status, str(body)[:300])
        return False

    doc = body.get("data") or {}
    current = []
    for row in doc.get("roles") or []:
        role = row.get("role")
        if role and role not in current:
            current.append(role)
    missing = [role for role in roles if role not in current]
    if not missing:
        print("role profile exists:", name, current)
        return True
    merged = current + missing
    status, body = request(
        "PUT", path, {"roles": [{"role": role} for role in merged]}
    )
    if status >= 400:
        print("! failed to update role profile", name, status, str(body)[:300])
        return False
    print("updated role profile:", name, merged)
    return True


def ensure_user(email, first_name, last_name, profile, roles, password):
    if not password:
        print("! missing password for", email)
        return False

    path = "/api/resource/User/" + urllib.parse.quote(email)
    payload = {
        "email": email,
        "first_name": first_name,
        "last_name": last_name,
        "enabled": 1,
        "user_type": "System User",
        "role_profile_name": profile,
        "roles": [{"role": role} for role in roles],
        "send_welcome_email": 0,
        "new_password": password,
    }
    status, body = request("GET", path)
    if status == 404:
        status, body = request("POST", "/api/resource/User", payload)
        action = "created"
    elif status == 200:
        status, body = request("PUT", path, payload)
        action = "updated"
    else:
        print("! could not read user", email, status, str(body)[:300])
        return False

    if status >= 400:
        print("! failed to write user", email, status, str(body)[:500])
        return False
    print(action, "user:", email, "profile:", profile, "roles:", roles)
    return True


def ensure_employee(email, first_name, last_name):
    row = get_one(
        "Employee",
        ["name", "employee_name", "company", "employment_type", "status", "user_id"],
        [["user_id", "=", email]],
    )
    if row:
        updates = {}
        if row.get("company") != COMPANY:
            updates["company"] = COMPANY
        if row.get("employment_type") != "Casual":
            updates["employment_type"] = "Casual"
        if row.get("status") != "Active":
            updates["status"] = "Active"
        if updates:
            path = "/api/resource/Employee/" + urllib.parse.quote(row["name"])
            status, body = request("PUT", path, updates)
            if status >= 400:
                print("! failed to update employee", row["name"], status, str(body)[:400])
                return None
            print("updated employee:", row["name"])
        else:
            print("employee exists:", row["name"])
        return row["name"]

    payload = {
        "doctype": "Employee",
        "first_name": first_name,
        "last_name": last_name,
        "gender": "Other",
        "date_of_birth": "1990-01-01",
        "date_of_joining": TODAY,
        "status": "Active",
        "company": COMPANY,
        "employment_type": "Casual",
        "user_id": email,
        "prefered_email": email,
        "personal_email": email,
    }
    status, body = request("POST", "/api/resource/Employee", payload)
    if status >= 400:
        print("! failed to create employee", email, status, str(body)[:500])
        return None
    name = (body.get("data") or {}).get("name")
    print("created employee:", name, "for", email)
    return name


def ensure_assignment(employee, employee_name):
    status, body = request("GET", "/api/resource/Project/" + urllib.parse.quote(PROJECT))
    project_id = PROJECT
    if status == 404:
        path = (
            "/api/resource/Project?fields="
            + urllib.parse.quote('["name","project_name"]')
            + "&filters="
            + urllib.parse.quote('[["status","=","Open"]]')
            + "&limit_page_length=1"
        )
        status, body = request("GET", path)
        rows = body.get("data") or [] if status == 200 else []
        if not rows:
            print("! no open project found for the test assignment")
            return False
        project_id = rows[0]["name"]
        status, body = request("GET", "/api/resource/Project/" + urllib.parse.quote(project_id))
    if status != 200:
        print("! could not read project", project_id, status, str(body)[:400])
        return False

    doc = body.get("data") or {}
    crew = doc.get("custom_event_crew") or []
    for row in crew:
        if row.get("employee") == employee:
            print("assignment exists:", employee, "on", project_id)
            return True

    rows = []
    for row in crew:
        rows.append(
            {
                "name": row.get("name"),
                "doctype": "Event Crew Member",
                "employee": row.get("employee"),
                "employee_name": row.get("employee_name"),
                "role": row.get("role"),
                "days": row.get("days"),
                "rate": row.get("rate"),
                "amount": row.get("amount"),
            }
        )
    rows.append(
        {
            "doctype": "Event Crew Member",
            "employee": employee,
            "employee_name": employee_name,
            "role": "App test crew",
            "days": 1,
            "rate": 500,
            "amount": 500,
        }
    )
    status, body = request(
        "PUT",
        "/api/resource/Project/" + urllib.parse.quote(project_id),
        {"custom_event_crew": rows},
    )
    if status >= 400:
        print("! failed to assign crew", project_id, status, str(body)[:500])
        return False
    print("assigned", employee, "to", project_id)
    return True


def system_settings(payload=None):
    path = "/api/resource/System%20Settings/System%20Settings"
    method = "GET" if payload is None else "PUT"
    return request(method, path, payload)


def login_and_check(email, password, checks):
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    data = urllib.parse.urlencode({"usr": email, "pwd": password}).encode("utf-8")
    req = urllib.request.Request(
        BASE + "/api/method/login",
        data=data,
        method="POST",
        headers={
            "Accept": "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
        },
    )
    try:
        with opener.open(req, timeout=60) as response:
            response.read()
    except urllib.error.HTTPError as error:
        print("! login failed for", email, error.code)
        return False

    ok = True
    for method, params in checks:
        path = BASE + "/api/method/" + method
        if params:
            path += "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(path, headers={"Accept": "application/json"})
        try:
            with opener.open(req, timeout=60) as response:
                body = json.loads(response.read().decode("utf-8") or "{}")
                payload = ((body.get("message") or {}).get("result") or {})
                print("login check", email, method, "ok" if payload.get("ok") else "unexpected")
                if not payload.get("ok"):
                    print("  response:", str(body)[:300])
                    ok = False
        except urllib.error.HTTPError as error:
            print("! login check failed", email, method, error.code)
            ok = False
    return ok


def main():
    if not CASUAL_PASSWORD or not SECURITY_PASSWORD:
        sys.exit(
            "Set WAYFARER_TEST_CASUAL_PASSWORD and WAYFARER_TEST_SECURITY_PASSWORD."
        )

    ok = ensure_role("Casual")
    ok = ensure_role("Security") and ok
    ok = ensure_role_profile("Casual", ["Casual", "Employee"]) and ok
    ok = ensure_role_profile("Security", ["Security"]) and ok
    allow_weak = os.environ.get("WAYFARER_TEST_ALLOW_WEAK_PASSWORDS") == "1"
    original_policy = None
    if allow_weak:
        status, body = system_settings()
        if status == 200:
            data = body.get("data") or {}
            original_policy = {
                "enable_password_policy": data.get("enable_password_policy"),
                "minimum_password_score": data.get("minimum_password_score"),
            }
            status, body = system_settings({"enable_password_policy": 0})
            if status >= 400:
                print("! could not temporarily disable password policy", str(body)[:300])
                original_policy = None
            else:
                print("password policy temporarily disabled for test passwords")
    try:
        ok = ensure_user(
            CASUAL_EMAIL, "Casual", "Test", "Casual", ["Casual", "Employee"], CASUAL_PASSWORD
        ) and ok
        ok = ensure_user(
            SECURITY_EMAIL, "Security", "Test", "Security", ["Security"], SECURITY_PASSWORD
        ) and ok
    finally:
        if original_policy is not None:
            status, body = system_settings(
                {
                    "enable_password_policy": original_policy.get("enable_password_policy") or 1,
                    "minimum_password_score": original_policy.get("minimum_password_score") or 2,
                }
            )
            print("password policy restored:", status)

    employee = ensure_employee(CASUAL_EMAIL, "Casual", "Test")
    if not employee:
        ok = False
    else:
        employee_row = get_one(
            "Employee", ["employee_name"], [["name", "=", employee]]
        ) or {}
        ok = ensure_assignment(employee, employee_row.get("employee_name") or "Casual Test") and ok

    ok = login_and_check(
        CASUAL_EMAIL,
        CASUAL_PASSWORD,
        [
            ("getCurrentUserRoles", None),
            ("getMyAssignments", None),
            ("getClaimOptions", None),
            ("listMyClaims", None),
        ],
    ) and ok
    ok = login_and_check(
        SECURITY_EMAIL,
        SECURITY_PASSWORD,
        [
            ("getCurrentUserRoles", None),
            ("listGateLogs", {"limit": 1}),
        ],
    ) and ok

    print("test accounts ready:", CASUAL_EMAIL, "/", SECURITY_EMAIL)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
