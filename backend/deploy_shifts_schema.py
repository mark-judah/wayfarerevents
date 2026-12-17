#!/usr/bin/env python3
"""Stream 3 schema for shifts, attendance and claim/attendance links.

Idempotent; never deletes data. Creates/ensures:
  * Shift Type "Day" (08:00-17:00) and "Night" (17:00-08:00)
  * HR Settings allow_multiple_shift_assignments = 1
  * Event Crew Member.shift (Day / Night / Both, default Day)
  * Shift Assignment.custom_project (link to the event)
  * Expense Claim Type.requires_attendance, seeded on Food and Meals
  * Expense Claim.custom_shift and custom_attendance

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_shifts_schema.py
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

SHIFTS = [
    ("Day", "08:00:00", "17:00:00"),
    ("Night", "17:00:00", "08:00:00"),
]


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


def ensure_shift_type(name, start, end):
    path = "/api/resource/Shift%20Type/" + urllib.parse.quote(name)
    status, _ = request("GET", path)
    if status == 200:
        print("shift type exists:", name)
        return True
    if status != 404:
        print("! could not read shift type", name, status)
        return False
    payload = {"name": name, "start_time": start, "end_time": end}
    status, body = request("POST", "/api/resource/Shift%20Type", payload)
    if status >= 400:
        print("! failed to create shift type", name, status, str(body)[:400])
        return False
    print("created shift type:", name, start, end)
    return True


def ensure_hr_setting():
    path = "/api/resource/HR%20Settings/HR%20Settings"
    status, body = request("GET", path)
    if status != 200:
        print("! could not read HR Settings", status, str(body)[:300])
        return False
    doc = body.get("data") or {}
    if int(doc.get("allow_multiple_shift_assignments") or 0) == 1:
        print("multiple shift assignments already enabled")
        return True
    status, body = request("PUT", path, {"allow_multiple_shift_assignments": 1})
    if status >= 400:
        print("! failed to enable multiple shift assignments", status, str(body)[:300])
        return False
    print("enabled multiple shift assignments")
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


def ensure_custom_field(doctype, fieldname, label, fieldtype, options, insert_after, in_list_view=0):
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
    if options:
        payload["options"] = options
    status, body = request("POST", "/api/resource/Custom%20Field", payload)
    if status >= 400:
        print("! failed field", doctype, fieldname, status, str(body)[:400])
        return False
    print("created field:", doctype, fieldname)
    return True


def seed_attendance_types():
    for name in ["Food", "Meals"]:
        path = "/api/resource/Expense%20Claim%20Type/" + urllib.parse.quote(name)
        status, body = request("GET", path)
        if status != 200:
            print("! expense claim type missing:", name, status)
            continue
        doc = body.get("data") or {}
        if int(doc.get("requires_attendance") or 0) == 1:
            print("requires_attendance already set:", name)
            continue
        status, body = request("PUT", path, {"requires_attendance": 1})
        if status >= 400:
            print("! failed to seed requires_attendance", name, status, str(body)[:300])
            return False
        print("set requires_attendance:", name)
    return True


def main():
    ok = True
    for name, start, end in SHIFTS:
        ok = ensure_shift_type(name, start, end) and ok
    ok = ensure_hr_setting() and ok
    fields = [
        ("Event Crew Member", "shift", "Shift", "Select", "Day\nNight\nBoth", "role", 1),
        ("Shift Assignment", "custom_project", "Event", "Link", "Project", "shift_type", 0),
        ("Expense Claim Type", "requires_attendance", "Requires Attendance", "Check", None, "expense_type", 1),
        ("Expense Claim", "custom_shift", "Shift", "Select", "Day\nNight\nBoth", "project", 0),
        ("Expense Claim", "custom_attendance", "Attendance Records", "Small Text", None, "custom_shift", 0),
    ]
    for doctype, fieldname, label, fieldtype, options, after, in_list in fields:
        ok = ensure_custom_field(
            doctype, fieldname, label, fieldtype, options, after, in_list
        ) and ok
    ok = seed_attendance_types() and ok
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
