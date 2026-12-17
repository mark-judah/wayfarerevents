#!/usr/bin/env python3
"""Customer breakages: log damage caused by customers and charge via sales invoice.

Idempotent; never deletes data. Ensures:
  * Breakage.breakage_type accepts Customer
  * Breakage.status accepts Charged
  * Breakage custom fields customer, customer_name, sales_invoice
  * Sales Item BREAKAGE-RECOVERY

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_breakage_customer_schema.py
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


def update_select_options(doctype, fieldname, options):
    path = "/api/resource/DocType/" + urllib.parse.quote(doctype)
    status, body = request("GET", path)
    if status != 200:
        print("! could not read", doctype, status)
        return False
    doc = body.get("data") or {}
    fields = doc.get("fields") or []
    changed = False
    found = False
    for field in fields:
        if field.get("fieldname") == fieldname:
            found = True
            if field.get("options") != options:
                field["options"] = options
                changed = True
    if not found:
        print("! field not found", doctype, fieldname)
        return False
    if not changed:
        print("field options already updated:", doctype, fieldname)
        return True
    status, body = request("PUT", path, {"fields": fields})
    if status >= 400:
        print("! failed to update", doctype, fieldname, status, str(body)[:400])
        return False
    print("updated field options:", doctype, fieldname)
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


def ensure_recovery_item():
    path = "/api/resource/Item/" + urllib.parse.quote("BREAKAGE-RECOVERY")
    status, _ = request("GET", path)
    if status == 200:
        print("item exists: BREAKAGE-RECOVERY")
        return True
    group = "Services"
    status, body = request(
        "GET",
        "/api/resource/Item%20Group?filters="
        + urllib.parse.quote(json.dumps([["is_group", "=", 0]]))
        + "&fields="
        + urllib.parse.quote('["name"]')
        + "&limit_page_length=5",
    )
    if status == 200:
        rows = body.get("data") or []
        names = [row.get("name") for row in rows]
        if "Services" in names:
            group = "Services"
        elif names:
            group = names[0]
    payload = {
        "doctype": "Item",
        "item_code": "BREAKAGE-RECOVERY",
        "item_name": "Breakage recovery",
        "item_group": group,
        "stock_uom": "Nos",
        "is_stock_item": 0,
        "is_sales_item": 1,
        "is_purchase_item": 0,
        "standard_rate": 0,
        "description": "Customer charge for breakage or damage",
    }
    status, body = request("POST", "/api/resource/Item", payload)
    if status >= 400:
        print("! failed to create recovery item", status, str(body)[:400])
        return False
    print("created item: BREAKAGE-RECOVERY")
    return True


def main():
    ok = True
    if not update_select_options("Breakage", "breakage_type", "Internal\nExternal\nCustomer"):
        ok = False
    if not update_select_options(
        "Breakage",
        "status",
        "Pending\nApproved\nPartially Deducted\nDeducted\nCharged\nRejected",
    ):
        ok = False
    if not ensure_custom_field("Breakage", "customer", "Customer", "Link", "Customer", "outsider_company"):
        ok = False
    if not ensure_custom_field("Breakage", "customer_name", "Customer Name", "Data", None, "customer"):
        ok = False
    if not ensure_custom_field("Breakage", "sales_invoice", "Sales Invoice", "Link", "Sales Invoice", "status"):
        ok = False
    if not ensure_recovery_item():
        ok = False
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
