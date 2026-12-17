#!/usr/bin/env python3
"""Master data doctypes for event types, gate person types and declared tools.

Idempotent; never deletes data. Creates/ensures:
  * Event Type doctype + seeds the existing enquiry event type choices
  * Gate Person Type doctype + seeds the existing gate person types
  * Gate Tool doctype + seeds common declared tools
  * Vehicle Plan Purpose doctype + seeds work-vehicle purposes
  * Event Enquiry.event_type linked to Event Type
  * Gate Log.person_type linked to Gate Person Type
  * Vehicle Plan.purpose linked to Vehicle Plan Purpose

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_master_data_schema.py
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
        "read": 1,
        "write": 1,
        "create": 1,
        "delete": 1,
        "report": 1,
        "export": 1,
        "print": 1,
        "email": 1,
        "share": 1,
    },
    {"role": "Director", "read": 1, "write": 1, "create": 1},
    {"role": "Projects Manager", "read": 1, "write": 1, "create": 1},
    {"role": "Accounts Manager", "read": 1, "write": 1, "create": 1},
    {"role": "Security", "read": 1, "write": 1, "create": 1},
]

EVENT_TYPES = [
    "Wedding and reception",
    "Corporate event or conference",
    "Private celebration",
    "Gala or fundraiser",
    "Launch or cocktail",
    "Intimate gathering",
]

PERSON_TYPES = [
    "Visitor",
    "Supplier",
    "Contractor",
    "Staff",
    "Casual",
    "Company Vehicle",
]

TOOLS = [
    "Drill",
    "Ladder",
    "Toolbox",
    "Generator",
    "Sound System",
    "Camera",
    "Lighting Kit",
    "Extension Cable",
]

VEHICLE_PURPOSES = [
    "Delivery",
    "Pickup",
    "Site visit",
    "Crew transport",
    "Equipment collection",
    "Maintenance",
    "Other",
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


def option_doctype(name, fieldname, label):
    return {
        "doctype": "DocType",
        "name": name,
        "module": "Custom",
        "custom": 1,
        "autoname": "field:" + fieldname,
        "engine": "InnoDB",
        "istable": 0,
        "issingle": 0,
        "track_changes": 1,
        "title_field": fieldname,
        "search_fields": fieldname,
        "sort_field": "modified",
        "sort_order": "DESC",
        "fields": [
            {
                "fieldname": fieldname,
                "label": label,
                "fieldtype": "Data",
                "reqd": 1,
                "unique": 1,
                "in_list_view": 1,
                "search_index": 1,
            },
            {
                "fieldname": "enabled",
                "label": "Enabled",
                "fieldtype": "Check",
                "default": "1",
                "in_list_view": 1,
            },
        ],
        "permissions": PERMS,
    }


def ensure_doctype(payload):
    name = payload["name"]
    path = "/api/resource/DocType/" + urllib.parse.quote(name)
    status, body = request("GET", path)
    if status == 200:
        print("doctype exists:", name)
        return True
    if status != 404:
        print("! could not read doctype", name, status, str(body)[:300])
        return False
    status, body = request("POST", "/api/resource/DocType", payload)
    if status >= 400:
        print("! failed to create doctype", name, status, str(body)[:600])
        return False
    print("created doctype:", name)
    return True


def ensure_record(doctype, field, value):
    path = "/api/resource/" + urllib.parse.quote(doctype) + "/" + urllib.parse.quote(value)
    status, _ = request("GET", path)
    if status == 200:
        return True
    if status != 404:
        print("! could not read", doctype, value, status)
        return False
    status, body = request(
        "POST",
        "/api/resource/" + urllib.parse.quote(doctype),
        {"doctype": doctype, field: value, "enabled": 1},
    )
    if status >= 400:
        print("! failed to seed", doctype, value, status, str(body)[:400])
        return False
    print("seeded:", doctype, value)
    return True


def link_doctype_field(doctype, fieldname, target_doctype):
    path = "/api/resource/DocType/" + urllib.parse.quote(doctype)
    status, body = request("GET", path)
    if status != 200:
        print("! could not read doctype", doctype, status)
        return False
    doc = body.get("data") or {}
    fields = doc.get("fields") or []
    changed = False
    found = False
    for field in fields:
        if field.get("fieldname") == fieldname:
            found = True
            if field.get("fieldtype") != "Link" or field.get("options") != target_doctype:
                field["fieldtype"] = "Link"
                field["options"] = target_doctype
                changed = True
    if not found:
        print("! field not found:", doctype, fieldname)
        return False
    if not changed:
        print("field already linked:", doctype, fieldname, "->", target_doctype)
        return True
    status, body = request("PUT", path, {"fields": fields})
    if status >= 400:
        print("! failed to link field", doctype, fieldname, status, str(body)[:600])
        return False
    print("linked field:", doctype, fieldname, "->", target_doctype)
    return True


def main():
    ok = True
    specs = [
        ("Event Type", "event_type", "Event Type", EVENT_TYPES),
        ("Gate Person Type", "person_type", "Person Type", PERSON_TYPES),
        ("Gate Tool", "tool_name", "Tool / Item", TOOLS),
        ("Vehicle Plan Purpose", "purpose", "Purpose", VEHICLE_PURPOSES),
    ]
    for name, fieldname, label, seeds in specs:
        if not ensure_doctype(option_doctype(name, fieldname, label)):
            ok = False
            continue
        for value in seeds:
            if not ensure_record(name, fieldname, value):
                ok = False
    if not link_doctype_field("Event Enquiry", "event_type", "Event Type"):
        ok = False
    if not link_doctype_field("Gate Log", "person_type", "Gate Person Type"):
        ok = False
    status, _ = request("GET", "/api/resource/DocType/" + urllib.parse.quote("Vehicle Plan"))
    if status == 200:
        if not link_doctype_field("Vehicle Plan", "purpose", "Vehicle Plan Purpose"):
            ok = False
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
