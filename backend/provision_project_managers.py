#!/usr/bin/env python3
"""Idempotently make the Wayfarer staff accounts Project Managers.

For each Project Manager user email:
  * ensures they hold the Frappe "Projects Manager" role
  * ensures they have a Permanent Employee record linked to their User

It never deletes anything and never changes passwords.
Usage:
    set -a; . ./.env.local; set +a
    python3 backend/provision_project_managers.py
"""
import datetime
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
PM_EMAILS = [
    item.strip()
    for item in os.environ.get(
        "WAYFARER_PROJECT_MANAGER_EMAILS", "vayocherry@gmail.com,cemadau@gmail.com"
    ).split(",")
    if item.strip()
]
COMPANY = os.environ.get("WAYFARER_TEST_COMPANY", "Warefarer Company Limited")
TODAY = datetime.date.today().isoformat()


def request(method, path, payload=None):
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
    try:
        with urllib.request.urlopen(req, timeout=60) as response:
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


def ensure_projects_manager_role(email):
    path = "/api/resource/User/" + urllib.parse.quote(email)
    status, body = request("GET", path)
    if status != 200:
        print("! user not found:", email, status)
        return False
    user = body.get("data") or {}
    roles = []
    names = []
    for row in user.get("roles") or []:
        role = row.get("role")
        if role:
            roles.append({"role": role})
            names.append(role)
    if "Projects Manager" in names:
        print("role exists:", email, "Projects Manager")
        return True
    roles.append({"role": "Projects Manager"})
    status, body = request("PUT", path, {"roles": roles})
    if status >= 400:
        print("! failed to add Projects Manager to", email, status, str(body)[:400])
        return False
    print("added Projects Manager role:", email)
    return True


def split_name(full_name):
    words = (full_name or "").strip().split()
    if not words:
        return "Project Manager", ""
    if len(words) == 1:
        return words[0], ""
    return words[0], " ".join(words[1:])


def ensure_permanent_employee(email):
    existing = get_one(
        "Employee",
        ["name", "employee_name", "employment_type", "status", "company", "user_id"],
        [["user_id", "=", email]],
    )
    if existing:
        updates = {}
        if existing.get("employment_type") != "Permanent":
            updates["employment_type"] = "Permanent"
        if existing.get("status") != "Active":
            updates["status"] = "Active"
        if existing.get("company") != COMPANY:
            updates["company"] = COMPANY
        if updates:
            status, body = request(
                "PUT",
                "/api/resource/Employee/" + urllib.parse.quote(existing["name"]),
                updates,
            )
            if status >= 400:
                print("! failed to update employee", existing["name"], status, str(body)[:400])
                return False
            print("updated permanent employee:", existing["name"], email)
        else:
            print("permanent employee exists:", existing["name"], email)
        return True

    status, body = request("GET", "/api/resource/User/" + urllib.parse.quote(email))
    if status != 200:
        print("! user not found for employee:", email)
        return False
    user = body.get("data") or {}
    first_name = (user.get("first_name") or "").strip()
    last_name = (user.get("last_name") or "").strip()
    if not first_name:
        first_name, last_name = split_name(user.get("full_name") or email.split("@")[0])

    payload = {
        "doctype": "Employee",
        "first_name": first_name,
        "last_name": last_name,
        "gender": "Prefer not to say",
        "date_of_birth": "1900-01-01",
        "date_of_joining": TODAY,
        "status": "Active",
        "company": COMPANY,
        "employment_type": "Permanent",
        "user_id": email,
        "personal_email": email,
        "prefered_email": email,
    }
    status, body = request("POST", "/api/resource/Employee", payload)
    if status >= 400:
        print("! failed to create permanent employee", email, status, str(body)[:500])
        return False
    name = (body.get("data") or {}).get("name")
    print("created permanent employee:", name, email)
    return True


def main():
    ok = True
    for email in PM_EMAILS:
        ok = ensure_projects_manager_role(email) and ok
        ok = ensure_permanent_employee(email) and ok
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
