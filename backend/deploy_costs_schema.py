#!/usr/bin/env python3
"""Stream 4 schema for costs, payments, payroll and breakages.

Idempotent; never deletes data. Creates/ensures:
  * Salary Component "Breakages" (Deduction) and its line in Salary Structure
    "Casual Daily Wage" deductions
  * Breakage doctype (Internal/External breakages recorded by team leaders,
    approved by the Project Manager, deducted on payroll)
  * Journal Entry custom fields custom_payment_kind, custom_event, custom_amount
  * Generic purchase Item "OUTSOURCING" for free-text outsourcing POs

Usage:
    set -a; . ./.env.local; set +a
    python3 backend/deploy_costs_schema.py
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
COMPANY = os.environ.get("WAYFARER_TEST_COMPANY", "Warefarer Company Limited")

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
    {"role": "Projects Manager", "read": 1, "write": 1, "create": 1},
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


def ensure_salary_component():
    path = "/api/resource/Salary%20Component/Breakages"
    status, _ = request("GET", path)
    if status == 200:
        print("salary component exists: Breakages")
        return True
    if status != 404:
        print("! could not read Salary Component Breakages", status)
        return False
    payload = {
        "doctype": "Salary Component",
        "salary_component": "Breakages",
        "salary_component_abbr": "BRK",
        "type": "Deduction",
        "description": "Deductions for approved internal breakages",
    }
    status, body = request("POST", "/api/resource/Salary%20Component", payload)
    if status >= 400:
        print("! failed to create Salary Component Breakages", status, str(body)[:400])
        return False
    print("created salary component: Breakages")
    return True


def ensure_salary_structure_deduction():
    path = "/api/resource/Salary%20Structure/Casual%20Daily%20Wage"
    status, body = request("GET", path)
    if status != 200:
        print("! could not read Salary Structure Casual Daily Wage", status)
        return False
    doc = body.get("data") or {}
    deductions = list(doc.get("deductions") or [])
    for row in deductions:
        if row.get("salary_component") == "Breakages":
            print("salary structure already has Breakages deduction")
            return True
    new_row = {
        "doctype": "Salary Detail",
        "salary_component": "Breakages",
        "abbr": "BRK",
        "amount": 0,
        "default_amount": 0,
        "amount_based_on_formula": 0,
        "depends_on_payment_days": 0,
        "do_not_include_in_total": 0,
        "do_not_include_in_accounts": 0,
        "statistical_component": 0,
        "is_tax_applicable": 0,
        "variable_based_on_taxable_salary": 0,
    }
    payload = {"deductions": deductions + [new_row]}
    status, body = request("PUT", path, payload)
    if status >= 400:
        if "UpdateAfterSubmitError" in str(body) or status == 417:
            print(
                "note: Salary Structure Casual Daily Wage is submitted; Breakages is kept as a "
                "Salary Component and applied per slip through Additional Salary."
            )
            return True
        print("! failed to add Breakages to Salary Structure", status, str(body)[:500])
        return False
    print("added Breakages deduction to Salary Structure Casual Daily Wage")
    return True


def breakage_doctype():
    return {
        "doctype": "DocType",
        "name": "Breakage",
        "module": "Custom",
        "custom": 1,
        "autoname": "naming_series:",
        "naming_series": "BRK-.YYYY.-.#####",
        "engine": "InnoDB",
        "istable": 0,
        "issingle": 0,
        "track_changes": 1,
        "title_field": "employee_name",
        "search_fields": "employee_name,outsider_name,project,status",
        "sort_field": "modified",
        "sort_order": "DESC",
        "fields": [
            {
                "fieldname": "naming_series",
                "label": "Series",
                "fieldtype": "Select",
                "options": "BRK-.YYYY.-.#####",
                "default": "BRK-.YYYY.-.#####",
                "reqd": 1,
                "hidden": 1,
            },
            {
                "fieldname": "breakage_type",
                "label": "Breakage Type",
                "fieldtype": "Select",
                "options": "Internal\nExternal",
                "default": "Internal",
                "reqd": 1,
                "in_list_view": 1,
            },
            {
                "fieldname": "item",
                "label": "Item",
                "fieldtype": "Link",
                "options": "Item",
                "in_list_view": 1,
            },
            {"fieldname": "item_name", "label": "Item Name", "fieldtype": "Data", "read_only": 1, "in_list_view": 1},
            {"fieldname": "qty", "label": "Quantity", "fieldtype": "Float", "default": "1"},
            {"fieldname": "rate", "label": "Rate", "fieldtype": "Currency"},
            {
                "fieldname": "employee",
                "label": "Casual",
                "fieldtype": "Link",
                "options": "Employee",
                "in_list_view": 1,
            },
            {
                "fieldname": "employee_name",
                "label": "Employee Name",
                "fieldtype": "Data",
                "read_only": 1,
                "in_list_view": 1,
            },
            {"fieldname": "outsider_name", "label": "Outsider Name", "fieldtype": "Data", "in_list_view": 1},
            {"fieldname": "outsider_company", "label": "Outsider Company", "fieldtype": "Data"},
            {
                "fieldname": "project",
                "label": "Event",
                "fieldtype": "Link",
                "options": "Project",
                "in_list_view": 1,
            },
            {"fieldname": "project_name", "label": "Event Name", "fieldtype": "Data", "read_only": 1},
            {
                "fieldname": "breakage_date",
                "label": "Date",
                "fieldtype": "Date",
                "default": "Today",
                "reqd": 1,
            },
            {"fieldname": "amount", "label": "Amount", "fieldtype": "Currency", "reqd": 1, "in_list_view": 1},
            {"fieldname": "description", "label": "Description", "fieldtype": "Small Text"},
            {"fieldname": "photo", "label": "Photo", "fieldtype": "Data"},
            {
                "fieldname": "status",
                "label": "Status",
                "fieldtype": "Select",
                "options": "Pending\nApproved\nPartially Deducted\nDeducted\nRejected",
                "default": "Pending",
                "reqd": 1,
                "in_list_view": 1,
            },
            {"fieldname": "deducted_amount", "label": "Deducted Amount", "fieldtype": "Currency", "default": "0", "read_only": 1},
            {"fieldname": "recorded_by", "label": "Recorded By", "fieldtype": "Link", "options": "User", "read_only": 1},
            {"fieldname": "approved_by", "label": "Approved By", "fieldtype": "Link", "options": "User", "read_only": 1},
            {"fieldname": "decision_note", "label": "Decision Note", "fieldtype": "Small Text"},
            {"fieldname": "salary_slip", "label": "Salary Slip", "fieldtype": "Link", "options": "Salary Slip", "read_only": 1},
            {"fieldname": "payroll_entry", "label": "Payroll Entry", "fieldtype": "Link", "options": "Payroll Entry", "read_only": 1},
        ],
        "permissions": FULL_PERMS,
    }


def ensure_doctype(payload):
    name = payload["name"]
    path = "/api/resource/DocType/" + urllib.parse.quote(name)
    status, _ = request("GET", path)
    if status == 200:
        print("doctype exists:", name)
        return True
    if status != 404:
        print("! could not read doctype", name, status)
        return False
    status, body = request("POST", "/api/resource/DocType", payload)
    if status >= 400:
        print("! failed to create doctype", name, status, str(body)[:500])
        return False
    print("created doctype:", name)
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


def ensure_outsourcing_item():
    path = "/api/resource/Item/OUTSOURCING"
    status, _ = request("GET", path)
    if status == 200:
        print("item exists: OUTSOURCING")
        return True
    if status != 404:
        print("! could not read Item OUTSOURCING", status)
        return False
    payload = {
        "doctype": "Item",
        "item_code": "OUTSOURCING",
        "item_name": "Outsourcing / miscellaneous purchase",
        "item_group": "Services" if resource_exists("Item Group", "Services") else "All Item Groups",
        "stock_uom": "Nos" if resource_exists("UOM", "Nos") else None,
        "is_stock_item": 0,
        "is_sales_item": 0,
        "is_purchase_item": 1,
        "standard_rate": 0,
    }
    if not payload["stock_uom"]:
        status, body = request("GET", "/api/resource/UOM?fields=" + urllib.parse.quote('["name"]') + "&limit_page_length=1")
        if status == 200 and body.get("data"):
            payload["stock_uom"] = body["data"][0].get("name")
    status, body = request("POST", "/api/resource/Item", payload)
    if status >= 400:
        # There may be an older default group name instead.
        print("! failed to create Item OUTSOURCING", status, str(body)[:400])
        return False
    print("created item: OUTSOURCING")
    return True


def resource_exists(doctype, name):
    status, _ = request(
        "GET",
        "/api/resource/" + urllib.parse.quote(doctype) + "/" + urllib.parse.quote(name),
    )
    return status == 200


def main():
    ok = ensure_salary_component()
    ok = ensure_salary_structure_deduction() and ok
    ok = ensure_doctype(breakage_doctype()) and ok
    fields = [
        ("Journal Entry", "custom_payment_kind", "Payment Kind", "Data", None, "posting_date"),
        ("Journal Entry", "custom_event", "Event", "Link", "Project", "custom_payment_kind"),
        ("Journal Entry", "custom_amount", "Payment Amount", "Currency", None, "custom_event"),
    ]
    for doctype, fieldname, label, fieldtype, options, after in fields:
        ok = ensure_custom_field(doctype, fieldname, label, fieldtype, options, after) and ok
    ok = ensure_outsourcing_item() and ok
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
