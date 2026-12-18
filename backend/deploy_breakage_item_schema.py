#!/usr/bin/env python3
"""Link Breakage records to the actual ERPNext Item that was broken.

Idempotent; never deletes data. Adds Breakage fields:
  item, item_name, qty, rate (amount remains the item qty x rate total).

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_breakage_item_schema.py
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


def ensure_custom_field(doctype, fieldname, label, fieldtype, options, insert_after, default=None):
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
    if default is not None:
        payload["default"] = default
    status, body = request("POST", "/api/resource/Custom%20Field", payload)
    if status >= 400:
        print("! failed field", doctype, fieldname, status, str(body)[:400])
        return False
    print("created field:", doctype, fieldname)
    return True


def main():
    ok = True
    if not ensure_custom_field("Breakage", "item", "Item", "Link", "Item", "breakage_type"):
        ok = False
    if not ensure_custom_field("Breakage", "item_name", "Item Name", "Data", None, "item"):
        ok = False
    if not ensure_custom_field("Breakage", "qty", "Quantity", "Float", None, "item_name", "1"):
        ok = False
    if not ensure_custom_field("Breakage", "rate", "Rate", "Currency", None, "qty"):
        ok = False
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
