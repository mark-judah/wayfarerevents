ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Security",
    "Wayfarer Security",
    "Guard",
    "Wayfarer Guard",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
)

user = frappe.session.user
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

name = (frappe.form_dict.get("name") or frappe.form_dict.get("delivery_note") or "").strip()
if not name:
    frappe.throw("Choose a delivery note.")
if len(name) > 140:
    name = name[:140]

doc = frappe.db.get_value(
    "Delivery Note",
    name,
    [
        "name",
        "customer",
        "customer_name",
        "posting_date",
        "status",
        "docstatus",
        "project",
        "total_qty",
        "grand_total",
    ],
    as_dict=True,
)
if not doc:
    frappe.throw("Delivery note not found.")
if frappe.utils.cint(doc.get("docstatus")) == 2:
    frappe.throw("That delivery note is cancelled.")

item_rows = frappe.get_all(
    "Delivery Note Item",
    filters={"parent": name, "parenttype": "Delivery Note"},
    fields=["item_code", "item_name", "description", "qty", "uom", "stock_uom", "warehouse"],
    order_by="idx asc",
    limit_page_length=200,
)
items = []
for row in item_rows:
    items.append(
        {
            "itemCode": row.get("item_code"),
            "itemName": row.get("item_name") or row.get("item_code"),
            "description": row.get("description") or None,
            "qty": frappe.utils.flt(row.get("qty")),
            "uom": row.get("uom") or row.get("stock_uom"),
            "warehouse": row.get("warehouse"),
        }
    )

project_id = doc.get("project") or None
project_name = (
    frappe.db.get_value("Project", project_id, "project_name") if project_id else None
)

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.get("name"),
        "customer": doc.get("customer"),
        "customerName": doc.get("customer_name"),
        "postingDate": str(doc.get("posting_date")) if doc.get("posting_date") else None,
        "status": doc.get("status"),
        "docstatus": frappe.utils.cint(doc.get("docstatus")),
        "project": project_id,
        "projectName": project_name,
        "items": items,
        "itemCount": len(items),
        "totalQty": frappe.utils.flt(doc.get("total_qty")),
        "grandTotal": frappe.utils.flt(doc.get("grand_total")),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
