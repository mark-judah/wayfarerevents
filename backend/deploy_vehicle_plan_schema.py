#!/usr/bin/env python3
"""Daily work vehicle plan doctype, visible to the gate and planners.

Idempotent; never deletes data. Creates the Vehicle Plan doctype and seeds
the required permissions.

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_vehicle_plan_schema.py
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

PERMS = [
    {
        "role": "System Manager",
        "read": 1, "write": 1, "create": 1, "delete": 1,
        "report": 1, "export": 1, "print": 1, "email": 1, "share": 1,
    },
    {"role": "Director", "read": 1, "write": 1, "create": 1},
    {"role": "Projects Manager", "read": 1, "write": 1, "create": 1},
    {"role": "Security", "read": 1},
    {"role": "Accounts Manager", "read": 1},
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


def vehicle_plan_doctype():
    return {
        "doctype": "DocType",
        "name": "Vehicle Plan",
        "module": "Custom",
        "custom": 1,
        "autoname": "naming_series:",
        "naming_series": "VP-.YYYY.-.#####",
        "engine": "InnoDB",
        "istable": 0,
        "issingle": 0,
        "track_changes": 1,
        "title_field": "vehicle",
        "search_fields": "vehicle,project,driver_name,destination",
        "sort_field": "modified",
        "sort_order": "DESC",
        "fields": [
            {
                "fieldname": "naming_series",
                "label": "Series",
                "fieldtype": "Select",
                "options": "VP-.YYYY.-.#####",
                "default": "VP-.YYYY.-.#####",
                "reqd": 1,
                "hidden": 1,
            },
            {
                "fieldname": "plan_date",
                "label": "Plan Date",
                "fieldtype": "Date",
                "reqd": 1,
                "in_list_view": 1,
                "search_index": 1,
            },
            {
                "fieldname": "vehicle",
                "label": "Vehicle",
                "fieldtype": "Link",
                "options": "Vehicle",
                "reqd": 1,
                "in_list_view": 1,
            },
            {
                "fieldname": "project",
                "label": "Event / Project",
                "fieldtype": "Link",
                "options": "Project",
                "in_list_view": 1,
            },
            {
                "fieldname": "driver_name",
                "label": "Driver",
                "fieldtype": "Data",
                "in_list_view": 1,
            },
            {
                "fieldname": "destination",
                "label": "Destination",
                "fieldtype": "Data",
            },
            {
                "fieldname": "purpose",
                "label": "Purpose",
                "fieldtype": "Link",
                "options": "Vehicle Plan Purpose",
                "in_list_view": 1,
            },
            {
                "fieldname": "notes",
                "label": "Notes",
                "fieldtype": "Small Text",
            },
            {
                "fieldname": "status",
                "label": "Status",
                "fieldtype": "Select",
                "options": "Planned\nCompleted\nCancelled",
                "default": "Planned",
                "in_list_view": 1,
            },
        ],
        "permissions": PERMS,
    }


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


def ensure_custom_field(doctype, fieldname, label, fieldtype, options, insert_after):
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


def main():
    path = "/api/resource/DocType/" + urllib.parse.quote("Vehicle Plan")
    status, _ = request("GET", path)
    if status == 200:
        print("doctype exists: Vehicle Plan")
    elif status != 404:
        print("! could not read doctype", status)
        sys.exit(1)
    else:
        status, body = request("POST", "/api/resource/DocType", vehicle_plan_doctype())
        if status >= 400:
            print("! failed to create Vehicle Plan", status, str(body)[:600])
            sys.exit(1)
        print("created doctype: Vehicle Plan")

    ok = True
    fields = [
        ("vehicle_arrived", "Vehicle Arrived", "Check", None, "status"),
        ("tasks_completed", "All Tasks / Deliveries Completed", "Check", None, "vehicle_arrived"),
        ("actual_notes", "What Actually Happened", "Small Text", None, "tasks_completed"),
        ("completed_by", "Completed By", "Link", "User", "actual_notes"),
        ("completed_by_name", "Completed By Name", "Data", None, "completed_by"),
        ("completed_on", "Completed On", "Datetime", None, "completed_by_name"),
    ]
    for fieldname, label, fieldtype, options, after in fields:
        ok = ensure_custom_field(
            "Vehicle Plan", fieldname, label, fieldtype, options, after
        ) and ok
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
