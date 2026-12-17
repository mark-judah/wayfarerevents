#!/usr/bin/env python3
"""Stream 1 schema for People, accounts and team leaders.

Idempotent; never deletes data. Creates/ensures:
  * Employment Type "Permanent" (Employee.employment_type is a Link)
  * Event Crew Member.is_team_leader (Check)
  * User.custom_must_change_password (Check)
  * System Settings.allow_login_using_user_name = 1 (phone-number username login)

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_people_schema.py
"""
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


def resource_exists(doctype, name):
    status, _ = request(
        "GET",
        "/api/resource/" + urllib.parse.quote(doctype) + "/" + urllib.parse.quote(name),
    )
    return status == 200


def ensure_employment_type():
    if resource_exists("Employment Type", "Permanent"):
        print("employment type exists: Permanent")
        return True
    status, body = request(
        "POST",
        "/api/resource/Employment%20Type",
        {"employee_type_name": "Permanent"},
    )
    if status >= 400:
        # Some ERPNext versions name the field differently; try name only.
        status, body = request(
            "POST",
            "/api/resource/Employment%20Type",
            {"name": "Permanent", "employee_type_name": "Permanent"},
        )
    if status >= 400:
        print("! failed to create Employment Type Permanent", status, str(body)[:400])
        return False
    print("created employment type: Permanent")
    return True


def field_exists(doctype, fieldname):
    filters = urllib.parse.quote(
        json.dumps([["dt", "=", doctype], ["fieldname", "=", fieldname]])
    )
    status, body = request(
        "GET",
        "/api/resource/Custom%20Field?fields="
        + urllib.parse.quote('["name"]')
        + "&filters="
        + filters
        + "&limit_page_length=1",
    )
    return status == 200 and bool(body.get("data"))


def ensure_custom_field(doctype, fieldname, label, fieldtype, insert_after, in_list_view=0):
    if field_exists(doctype, fieldname):
        print("field exists:", doctype, fieldname)
        return True
    payload = {
        "doctype": "Custom Field",
        "dt": doctype,
        "fieldname": fieldname,
        "label": label,
        "fieldtype": fieldtype,
        "insert_after": insert_after,
        "module": "Custom",
        "in_list_view": in_list_view,
        "hidden": 0,
    }
    status, body = request("POST", "/api/resource/Custom%20Field", payload)
    if status >= 400:
        print("! failed field", doctype, fieldname, status, str(body)[:400])
        return False
    print("created field:", doctype, fieldname)
    return True


def ensure_username_login():
    path = "/api/resource/System%20Settings/System%20Settings"
    status, body = request("GET", path)
    if status != 200:
        print("! could not read System Settings", status, str(body)[:300])
        return False
    doc = body.get("data") or {}
    if int(doc.get("allow_login_using_user_name") or 0) == 1:
        print("username login already enabled")
        return True
    status, body = request(
        "PUT", path, {"allow_login_using_user_name": 1}
    )
    if status >= 400:
        print("! failed to enable username login", status, str(body)[:400])
        return False
    print("enabled login using username (phone number)")
    return True


def main():
    ok = ensure_employment_type()
    ok = ensure_custom_field(
        "Event Crew Member",
        "is_team_leader",
        "Team Leader",
        "Check",
        "role",
        in_list_view=1,
    ) and ok
    ok = ensure_custom_field(
        "User",
        "custom_must_change_password",
        "Must Change Password",
        "Check",
        "enabled",
        in_list_view=0,
    ) and ok
    ok = ensure_username_login() and ok
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
