ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Wayfarer Finance",
    "Finance",
    "Accounts Manager",
    "Accounts User",
    "Purchase Manager",
    "Purchase User",
)

user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)

allowed = user == "Administrator"
if not allowed:
    for role_row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        if role_row.get("role") in ALLOWED_ROLES:
            allowed = True
if not allowed:
    frappe.throw("Not permitted.")


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


supplier = clean("supplier", 140)
if not supplier:
    frappe.throw("Choose the supplier.")
if not frappe.db.exists("Supplier", supplier):
    frappe.throw("Supplier not found.")
supplier_row = frappe.db.get_value(
    "Supplier", supplier, ["supplier_name", "disabled"], as_dict=True
)
if supplier_row and supplier_row.get("disabled"):
    frappe.throw("That supplier is disabled.")

project_id = clean("project", 140)
project = None
if project_id:
    project = frappe.db.get_value(
        "Project",
        project_id,
        ["name", "project_name", "company", "cost_center"],
        as_dict=True,
    )
    if not project:
        frappe.throw("Event not found.")

company = clean("company", 140) or (project.get("company") if project else None)
if not company:
    companies = frappe.get_all("Company", fields=["name"], limit_page_length=1)
    if companies:
        company = companies[0].get("name")
if not company:
    frappe.throw("No company is configured on this site.")
currency = frappe.db.get_value("Company", company, "default_currency") or "KES"

cost_center = clean("cost_center", 140)
if not cost_center and project:
    cost_center = project.get("cost_center")
if cost_center and not frappe.db.exists("Cost Center", cost_center):
    frappe.throw("The selected cost centre was not found.")

txn_date = clean("transaction_date", 20) or frappe.utils.today()
expected_date = clean("expected_date", 20) or txn_date
try:
    txn_date = str(frappe.utils.getdate(txn_date))
    expected_date = str(frappe.utils.getdate(expected_date))
except Exception:
    frappe.throw("Enter valid transaction and expected dates.")

raw_items = frappe.form_dict.get("items")
if isinstance(raw_items, str):
    try:
        items = json.loads(raw_items)
    except Exception:
        frappe.throw("The PO items are not valid.")
elif isinstance(raw_items, list):
    items = raw_items
else:
    items = []
if not items:
    frappe.throw("Add at least one item or service to the purchase order.")
if len(items) > 50:
    frappe.throw("Too many lines on one purchase order.")

po_items = []
for line in items:
    if not isinstance(line, dict):
        continue
    item_code = str(line.get("item_code") or "").strip()
    description = str(line.get("description") or line.get("item_name") or "").strip()
    if not description and item_code:
        description = item_code
    if not description and not item_code:
        continue
    if len(description) > 500:
        description = description[:500]
    if not item_code:
        item_code = "OUTSOURCING"
    if not frappe.db.exists("Item", item_code):
        item_code = "OUTSOURCING"
    if not frappe.db.exists("Item", item_code):
        frappe.throw("No default outsourcing item is configured on this site.")
    item_row = frappe.db.get_value(
        "Item",
        item_code,
        ["item_name", "stock_uom", "is_stock_item"],
        as_dict=True,
    )
    qty = frappe.utils.flt(line.get("qty"))
    if qty <= 0:
        qty = 1
    rate = frappe.utils.flt(line.get("rate"))
    if rate < 0:
        frappe.throw("Rates cannot be negative.")
    uom = str(line.get("uom") or (item_row.get("stock_uom") if item_row else None) or "Nos")
    row = {
        "item_code": item_code,
        "item_name": item_row.get("item_name") if item_row else item_code,
        "description": description or (item_row.get("item_name") if item_row else item_code),
        "qty": qty,
        "rate": rate,
        "uom": uom,
        "stock_uom": item_row.get("stock_uom") if item_row else uom,
        "schedule_date": expected_date,
    }
    if cost_center:
        row["cost_center"] = cost_center
    po_items.append(row)
if not po_items:
    frappe.throw("Add at least one item or service with a description.")

doc = frappe.get_doc(
    {
        "doctype": "Purchase Order",
        "supplier": supplier,
        "company": company,
        "transaction_date": txn_date,
        "schedule_date": expected_date,
        "currency": currency,
        "conversion_rate": 1,
        "project": project_id or None,
        "cost_center": cost_center,
        "remarks": clean("remarks", 1000) or None,
        "items": po_items,
    }
)
doc.flags.ignore_permissions = True
doc.insert()
doc.submit()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "status": doc.status,
        "supplier": doc.supplier,
        "supplierName": doc.supplier_name or supplier_row.get("supplier_name") if supplier_row else doc.supplier,
        "amount": frappe.utils.flt(doc.grand_total),
        "currency": doc.currency,
        "date": str(doc.transaction_date) if doc.transaction_date else txn_date,
        "project": doc.get("project"),
        "costCenter": doc.get("cost_center"),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
