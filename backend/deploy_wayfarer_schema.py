#!/usr/bin/env python3
"""Extend the Wayfarer Events site schema for the field-app workflows.

This is idempotent and never deletes data. It creates:
  * Project: event contact, contact phone, max casuals, max days
  * Employee: ID number, location, next of kin, next-of-kin phone
  * Supplier: contact person, phone, email, location
  * Gate Log: employee host/person, purpose/service/activity/payment links,
    vehicle registration, driver, destination and mileage
  * Configurable gate option doctypes, seeded with defaults
  * Supplier Group "Contractor"
  * Workspace link cards for Events, Gate, People and Buying

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_wayfarer_schema.py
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

OPTION_DOCTYPES = [
    {
        "name": "Gate Purpose",
        "fieldname": "purpose",
        "label": "Purpose",
        "values": ["Site survey", "Appointment", "Landscaping", "Delivery", "Visit", "Official"],
    },
    {
        "name": "Gate Contractor Service",
        "fieldname": "service",
        "label": "Service",
        "values": ["Carpentry", "Repairs & Maintenance", "Welding", "Network Maintenance"],
    },
    {
        "name": "Gate Supplier Activity",
        "fieldname": "activity",
        "label": "Activity",
        "values": ["Pickup", "Return", "Delivery"],
    },
    {
        "name": "Gate Payment Mode",
        "fieldname": "mode",
        "label": "Payment Mode",
        "values": ["PM", "MPESA", "Cash", "Bank Transfer"],
    },
]

OPTION_PERMISSIONS = [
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
    {"role": "Director", "read": 1},
    {"role": "HR Manager", "read": 1},
    {"role": "Security", "read": 1},
    {"role": "Projects Manager", "read": 1},
]

WORKSPACE_CARDS = [
    (
        "Event Desk",
        [
            ("Events", "DocType", "Project"),
            ("Event Enquiry", "DocType", "Event Enquiry"),
            ("Expense Claim", "DocType", "Expense Claim"),
            ("Expense Claim Type", "DocType", "Expense Claim Type"),
        ],
    ),
    (
        "Gate Desk",
        [
            ("Gate Log", "DocType", "Gate Log"),
            ("Gate Purpose", "DocType", "Gate Purpose"),
            ("Gate Contractor Service", "DocType", "Gate Contractor Service"),
            ("Gate Supplier Activity", "DocType", "Gate Supplier Activity"),
            ("Gate Payment Mode", "DocType", "Gate Payment Mode"),
        ],
    ),
    (
        "People",
        [
            ("Employee", "DocType", "Employee"),
            ("Attendance", "DocType", "Attendance"),
        ],
    ),
    (
        "Buying & Logistics",
        [
            ("Supplier", "DocType", "Supplier"),
            ("Purchase Order", "DocType", "Purchase Order"),
            ("Delivery Note", "DocType", "Delivery Note"),
        ],
    ),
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


def resource_get(doctype, name):
    return request("GET", "/api/resource/" + urllib.parse.quote(doctype) + "/" + urllib.parse.quote(name))


def docfield_exists(doctype, fieldname):
    path = (
        "/api/resource/DocField?fields="
        + urllib.parse.quote('["name"]')
        + "&filters="
        + urllib.parse.quote(json.dumps([["parent", "=", doctype], ["fieldname", "=", fieldname]]))
        + "&limit_page_length=1"
    )
    status, body = request("GET", path)
    return status == 200 and bool(body.get("data"))


def ensure_option_doctype(spec):
    name = spec["name"]
    field = spec["fieldname"]
    path = "/api/resource/DocType/" + urllib.parse.quote(name)
    status, body = request("GET", path)
    if status == 200:
        print("doctype exists:", name)
        return True
    if status != 404:
        print("! could not read doctype", name, status, str(body)[:300])
        return False

    payload = {
        "doctype": "DocType",
        "name": name,
        "module": "Custom",
        "custom": 1,
        "autoname": "field:" + field,
        "engine": "InnoDB",
        "istable": 0,
        "issingle": 0,
        "track_changes": 1,
        "title_field": field,
        "search_fields": field,
        "sort_field": "modified",
        "sort_order": "DESC",
        "fields": [
            {
                "fieldname": field,
                "label": spec["label"],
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
        "permissions": OPTION_PERMISSIONS,
    }
    status, body = request("POST", "/api/resource/DocType", payload)
    if status >= 400:
        print("! failed to create doctype", name, status, str(body)[:500])
        return False
    print("created doctype:", name)
    return True


def seed_options(spec):
    ok = True
    for value in spec["values"]:
        status, body = resource_get(spec["name"], value)
        if status == 200:
            continue
        if status != 404:
            print("! could not read option", spec["name"], value, status, str(body)[:300])
            ok = False
            continue
        status, body = request(
            "POST",
            "/api/resource/" + urllib.parse.quote(spec["name"]),
            {spec["fieldname"]: value, "enabled": 1},
        )
        if status >= 400:
            print("! failed to seed", spec["name"], value, status, str(body)[:400])
            ok = False
    if ok:
        print("seeded options:", spec["name"])
    return ok


def ensure_custom_field(doctype, fieldname, label, fieldtype, options=None, insert_after=None, read_only=0, in_list_view=0):
    if docfield_exists(doctype, fieldname):
        print("field exists:", doctype, fieldname)
        return True
    custom_name = doctype + "-" + fieldname
    status, body = request("GET", "/api/resource/Custom%20Field/" + urllib.parse.quote(custom_name))
    if status == 200:
        print("custom field exists:", doctype, fieldname)
        return True
    if status != 404:
        print("! could not read custom field", doctype, fieldname, status, str(body)[:300])
        return False
    payload = {
        "doctype": "Custom Field",
        "dt": doctype,
        "fieldname": fieldname,
        "label": label,
        "fieldtype": fieldtype,
        "insert_after": insert_after,
        "module": "Custom",
        "read_only": read_only,
        "in_list_view": in_list_view,
        "hidden": 0,
    }
    if options:
        payload["options"] = options
    status, body = request("POST", "/api/resource/Custom%20Field", payload)
    if status >= 400:
        print("! failed field", doctype, fieldname, status, str(body)[:500])
        return False
    print("created field:", doctype, fieldname)
    return True


def ensure_supplier_group():
    status, body = resource_get("Supplier Group", "Contractor")
    if status == 200:
        print("supplier group exists: Contractor")
        return True
    if status != 404:
        print("! could not read Supplier Group Contractor", status, str(body)[:300])
        return False
    status, body = request(
        "POST",
        "/api/resource/Supplier%20Group",
        {
            "supplier_group_name": "Contractor",
            "parent_supplier_group": "All Supplier Groups",
            "is_group": 0,
        },
    )
    if status >= 400:
        print("! failed to create Supplier Group Contractor", status, str(body)[:500])
        return False
    print("created supplier group: Contractor")
    return True


def ensure_workspace():
    path = "/api/resource/Workspace/Events"
    status, body = request("GET", path)
    if status != 200:
        print("! could not read Events workspace", status, str(body)[:300])
        return False
    doc = body.get("data") or {}
    links = list(doc.get("links") or [])
    existing_labels = set()
    for row in links:
        if row.get("label"):
            existing_labels.add(row.get("label"))

    for card, card_links in WORKSPACE_CARDS:
        if card not in existing_labels:
            links.append({"type": "Card Break", "label": card, "hidden": 0, "onboard": 0})
            existing_labels.add(card)
        for label, link_type, link_to in card_links:
            if label in existing_labels:
                continue
            links.append(
                {
                    "type": "Link",
                    "label": label,
                    "link_type": link_type,
                    "link_to": link_to,
                    "hidden": 0,
                    "onboard": 0,
                    "is_query_report": 0,
                }
            )
            existing_labels.add(label)

    try:
        content = json.loads(doc.get("content") or "[]")
    except ValueError:
        content = []
    block_ids = set()
    for block in content:
        if isinstance(block, dict) and block.get("id"):
            block_ids.add(block.get("id"))
    for index, (card, _) in enumerate(WORKSPACE_CARDS):
        block_id = "wfeCard" + str(index)
        if block_id not in block_ids:
            content.append(
                {
                    "id": block_id,
                    "type": "card",
                    "data": {"card_name": card, "col": 6},
                }
            )

    status, body = request(
        "PUT",
        path,
        {"links": links, "content": json.dumps(content, separators=(",", ":"))},
    )
    if status >= 400:
        print("! failed to update Events workspace", status, str(body)[:500])
        return False
    print("updated Events workspace cards:", [card for card, _ in WORKSPACE_CARDS])
    return True


def main():
    ok = True
    for spec in OPTION_DOCTYPES:
        ok = ensure_option_doctype(spec) and ok
    for spec in OPTION_DOCTYPES:
        ok = seed_options(spec) and ok

    fields = [
        ("Project", "custom_event_contact", "Event Contact", "Data", None, "custom_venue", 0, 0),
        ("Project", "custom_event_contact_phone", "Event Contact Phone", "Data", None, "custom_event_contact", 0, 0),
        ("Project", "custom_max_casuals", "Max Casuals", "Int", None, "custom_event_contact_phone", 0, 0),
        ("Project", "custom_max_days", "Max Days", "Int", None, "custom_max_casuals", 0, 0),
        ("Employee", "custom_id_number", "ID Number", "Data", None, "cell_number", 0, 1),
        ("Employee", "custom_location", "Location", "Data", None, "custom_id_number", 0, 1),
        ("Employee", "custom_next_of_kin", "Next of Kin", "Data", None, "custom_location", 0, 0),
        ("Employee", "custom_next_of_kin_phone", "Next of Kin Phone", "Data", None, "custom_next_of_kin", 0, 0),
        ("Supplier", "custom_contact_person", "Contact Person", "Data", None, "supplier_name", 0, 1),
        ("Supplier", "custom_contact_phone", "Contact Phone", "Data", None, "custom_contact_person", 0, 1),
        ("Supplier", "custom_contact_email", "Contact Email", "Data", None, "custom_contact_phone", 0, 0),
        ("Supplier", "custom_location", "Location", "Data", None, "custom_contact_email", 0, 0),
        ("Gate Log", "employee", "Employee", "Link", "Employee", "person_name", 0, 1),
        ("Gate Log", "employee_name", "Employee Name", "Data", None, "employee", 1, 1),
        ("Gate Log", "visit_purpose", "Visit Purpose", "Link", "Gate Purpose", "id_number", 0, 1),
        ("Gate Log", "contractor_service", "Contractor Service", "Link", "Gate Contractor Service", "supplier_name", 0, 1),
        ("Gate Log", "supplier_activity", "Supplier Activity", "Link", "Gate Supplier Activity", "contractor_service", 0, 1),
        ("Gate Log", "payment_mode", "Payment Mode", "Link", "Gate Payment Mode", "supplier_activity", 0, 1),
        ("Gate Log", "driver_name", "Driver Name", "Data", None, "vehicle_no", 0, 1),
        ("Gate Log", "vehicle_registration", "Vehicle Registration No", "Data", None, "driver_name", 0, 1),
        ("Gate Log", "destination", "Destination", "Data", None, "delivery_note_name", 0, 1),
        ("Gate Log", "mileage", "Mileage", "Float", None, "destination", 0, 0),
    ]
    for doctype, fieldname, label, fieldtype, options, after, read_only, in_list in fields:
        ok = ensure_custom_field(
            doctype,
            fieldname,
            label,
            fieldtype,
            options,
            after,
            read_only,
            in_list,
        ) and ok

    ok = ensure_supplier_group() and ok
    ok = ensure_workspace() and ok
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
