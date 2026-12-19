#!/usr/bin/env python3
"""Stream 2 schema for the gate: vehicle types, plate formats, visitors and tools.

Idempotent; never deletes data. Creates/ensures:
  * Vehicle Type doctype (Car, Motorbike, Pickup, Lorry, Bus, Other)
  * Plate Format doctype (Kenyan new/old, motorcycle, special/foreign)
  * Gate Log Item child table (tools declared at the gate)
  * Visitor master doctype (non-employee gate people by ID)
  * Custom fields: Vehicle.custom_vehicle_type; Gate Log.id_type, visitor,
    vehicle_type, tools, duplicate_flag

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_gate_schema.py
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

FULL_PERMS = [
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
    {"role": "Security", "read": 1, "write": 1, "create": 1},
]

VEHICLE_TYPES = ["Car", "Motorbike", "Pickup", "Lorry", "Bus", "Other"]

PLATE_FORMATS = [
    {
        "format_name": "Car - new series",
        "pattern": "LLLNNNL",
        "example": "KDA 123A",
    },
    {
        "format_name": "Car - old series",
        "pattern": "LLLNNN",
        "example": "KAA 123",
    },
    {
        "format_name": "Motorcycle",
        "pattern": "LLLNNNL",
        "example": "KME 123A",
    },
    {
        "format_name": "Special or foreign",
        "pattern": "PREFIX:CD,UN,GK,KDF",
        "example": "CD1234",
    },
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


def ensure_record(doctype, name, payload):
    path = (
        "/api/resource/"
        + urllib.parse.quote(doctype)
        + "/"
        + urllib.parse.quote(name)
    )
    status, body = request("GET", path)
    if status == 200:
        print("exists:", doctype, name)
        if doctype == "Plate Format":
            current = (body.get("data") or {}).get("pattern")
            if payload.get("pattern") and current != payload.get("pattern"):
                status, body = request("PUT", path, {"pattern": payload.get("pattern"), "example": payload.get("example")})
                if status >= 400:
                    print("! failed to update", doctype, name, status, str(body)[:300])
                    return False
                print("updated:", doctype, name)
        return True
    if status != 404:
        print("! could not read", doctype, name, status)
        return False
    status, body = request("POST", "/api/resource/" + urllib.parse.quote(doctype), payload)
    if status >= 400:
        print("! failed to seed", doctype, name, status, str(body)[:400])
        return False
    print("seeded:", doctype, name)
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


def ensure_custom_field(doctype, fieldname, label, fieldtype, options, insert_after, read_only=0, in_list_view=0):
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
        "read_only": read_only,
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


def vehicle_type_doctype():
    return {
        "doctype": "DocType",
        "name": "Vehicle Type",
        "module": "Custom",
        "custom": 1,
        "autoname": "field:vehicle_type_name",
        "engine": "InnoDB",
        "istable": 0,
        "issingle": 0,
        "track_changes": 1,
        "title_field": "vehicle_type_name",
        "search_fields": "vehicle_type_name",
        "sort_field": "modified",
        "sort_order": "DESC",
        "fields": [
            {
                "fieldname": "vehicle_type_name",
                "label": "Vehicle Type",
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
        "permissions": FULL_PERMS,
    }


def plate_format_doctype():
    return {
        "doctype": "DocType",
        "name": "Plate Format",
        "module": "Custom",
        "custom": 1,
        "autoname": "field:format_name",
        "engine": "InnoDB",
        "istable": 0,
        "issingle": 0,
        "track_changes": 1,
        "title_field": "format_name",
        "search_fields": "format_name,example",
        "sort_field": "modified",
        "sort_order": "DESC",
        "fields": [
            {
                "fieldname": "format_name",
                "label": "Format Name",
                "fieldtype": "Data",
                "reqd": 1,
                "unique": 1,
                "in_list_view": 1,
            },
            {
                "fieldname": "pattern",
                "label": "Pattern",
                "fieldtype": "Data",
                "reqd": 1,
                "description": "L = letter, N = digit, FREE = any 3-12 letters/digits",
                "in_list_view": 1,
            },
            {"fieldname": "example", "label": "Example", "fieldtype": "Data", "in_list_view": 1},
            {
                "fieldname": "enabled",
                "label": "Enabled",
                "fieldtype": "Check",
                "default": "1",
                "in_list_view": 1,
            },
        ],
        "permissions": FULL_PERMS,
    }


def gate_log_item_doctype():
    return {
        "doctype": "DocType",
        "name": "Gate Log Item",
        "module": "Custom",
        "custom": 1,
        "istable": 1,
        "editable_grid": 1,
        "engine": "InnoDB",
        "fields": [
            {
                "fieldname": "item_name",
                "label": "Tool / Item",
                "fieldtype": "Data",
                "reqd": 1,
                "in_list_view": 1,
            },
            {
                "fieldname": "quantity",
                "label": "Quantity",
                "fieldtype": "Float",
                "default": "1",
                "reqd": 1,
                "in_list_view": 1,
            },
            {
                "fieldname": "returned",
                "label": "Returned",
                "fieldtype": "Check",
                "default": "0",
                "in_list_view": 1,
            },
        ],
        "permissions": [],
    }


def visitor_doctype():
    return {
        "doctype": "DocType",
        "name": "Visitor",
        "module": "Custom",
        "custom": 1,
        "autoname": "naming_series:",
        "naming_series": "VIS-.YYYY.-.#####",
        "engine": "InnoDB",
        "istable": 0,
        "issingle": 0,
        "track_changes": 1,
        "title_field": "visitor_name",
        "search_fields": "visitor_name,id_number,phone,company",
        "sort_field": "modified",
        "sort_order": "DESC",
        "fields": [
            {
                "fieldname": "naming_series",
                "label": "Series",
                "fieldtype": "Select",
                "options": "VIS-.YYYY.-.#####",
                "default": "VIS-.YYYY.-.#####",
                "reqd": 1,
                "hidden": 1,
            },
            {
                "fieldname": "visitor_name",
                "label": "Visitor Name",
                "fieldtype": "Data",
                "reqd": 1,
                "in_list_view": 1,
                "search_index": 1,
            },
            {
                "fieldname": "id_type",
                "label": "ID Type",
                "fieldtype": "Select",
                "options": "National ID\nPassport\nAlien ID\nOther",
                "default": "National ID",
                "reqd": 1,
            },
            {
                "fieldname": "id_number",
                "label": "ID Number",
                "fieldtype": "Data",
                "reqd": 1,
                "unique": 1,
                "in_list_view": 1,
                "search_index": 1,
            },
            {"fieldname": "phone", "label": "Phone", "fieldtype": "Data", "in_list_view": 1},
            {"fieldname": "company", "label": "Company", "fieldtype": "Data"},
            {"fieldname": "notes", "label": "Notes", "fieldtype": "Small Text"},
        ],
        "permissions": FULL_PERMS,
    }


def main():
    ok = ensure_doctype(vehicle_type_doctype())
    ok = ensure_doctype(plate_format_doctype()) and ok
    ok = ensure_doctype(gate_log_item_doctype()) and ok
    ok = ensure_doctype(visitor_doctype()) and ok

    for value in VEHICLE_TYPES:
        ok = ensure_record(
            "Vehicle Type", value, {"vehicle_type_name": value, "enabled": 1}
        ) and ok
    for spec in PLATE_FORMATS:
        ok = ensure_record(
            "Plate Format",
            spec["format_name"],
            {**spec, "enabled": 1},
        ) and ok

    fields = [
        ("Vehicle", "custom_vehicle_type", "Vehicle Type", "Link", "Vehicle Type", "license_plate", 0, 1),
        ("Gate Log", "id_type", "ID Type", "Select", "National ID\nPassport\nAlien ID\nOther", "id_number", 0, 0),
        ("Gate Log", "visitor", "Visitor", "Link", "Visitor", "id_number", 1, 0),
        ("Gate Log", "vehicle_type", "Vehicle Type", "Link", "Vehicle Type", "vehicle_no", 0, 1),
        ("Gate Log", "tools", "Tools Declared", "Table", "Gate Log Item", "items", 0, 0),
        ("Gate Log", "duplicate_flag", "Duplicate Flag", "Small Text", None, "visitor", 1, 0),
        ("Gate Log", "delivery_goods_confirmed", "Goods Confirmed", "Check", None, "delivery_note", 0, 0),
    ]
    for doctype, fieldname, label, fieldtype, options, after, read_only, in_list in fields:
        ok = ensure_custom_field(
            doctype, fieldname, label, fieldtype, options, after, read_only, in_list
        ) and ok

    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
