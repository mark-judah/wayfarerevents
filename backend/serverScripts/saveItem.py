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
    "Sales Manager",
    "Sales User",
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


def to_bool(value, default):
    if value is None or value == "":
        return default
    if value is True:
        return True
    if value in (1, "1", "true", "True", "yes"):
        return True
    return False


item_code = clean("item_code", 140)
item_name = clean("item_name", 140)
item_group = clean("item_group", 140)
stock_uom = clean("stock_uom", 40) or "Nos"
if not item_code and item_name:
    item_code = item_name
if not item_code:
    frappe.throw("Enter an item code or item name.")
if not frappe.db.exists("UOM", stock_uom):
    uom_rows = frappe.get_all("UOM", fields=["name"], limit_page_length=1)
    if uom_rows:
        stock_uom = uom_rows[0].get("name")
if not frappe.db.exists("Item Group", item_group):
    groups = frappe.get_all(
        "Item Group", filters={"is_group": 0}, fields=["name"], limit_page_length=5
    )
    item_group = None
    for row in groups:
        if row.get("name") == "Services":
            item_group = row.get("name")
    if not item_group and groups:
        item_group = groups[0].get("name")
if not item_group:
    frappe.throw("No item group is configured on this site.")

if frappe.db.exists("Item", item_code):
    doc = frappe.get_doc("Item", item_code)
    if item_name:
        doc.item_name = item_name
    doc.item_group = item_group
    doc.stock_uom = stock_uom
else:
    doc = frappe.get_doc(
        {
            "doctype": "Item",
            "item_code": item_code,
            "item_name": item_name or item_code,
            "item_group": item_group,
            "stock_uom": stock_uom,
        }
    )

doc.is_stock_item = 1 if to_bool(frappe.form_dict.get("is_stock_item"), False) else 0
doc.is_sales_item = 1 if to_bool(frappe.form_dict.get("is_sales_item"), True) else 0
doc.is_purchase_item = 1 if to_bool(frappe.form_dict.get("is_purchase_item"), True) else 0
rate_raw = frappe.form_dict.get("standard_rate")
if rate_raw not in (None, ""):
    rate = frappe.utils.flt(rate_raw)
    if rate < 0:
        frappe.throw("The rate cannot be negative.")
    doc.standard_rate = rate
description = clean("description", 1000)
if description:
    doc.description = description
doc.flags.ignore_permissions = True
if doc.is_new():
    doc.insert()
else:
    doc.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "itemCode": doc.item_code,
        "name": doc.item_name or doc.item_code,
        "itemGroup": doc.get("item_group"),
        "uom": doc.get("stock_uom"),
        "standardRate": frappe.utils.flt(doc.get("standard_rate")),
        "isStockItem": bool(doc.get("is_stock_item")),
        "isSalesItem": bool(doc.get("is_sales_item")),
        "isPurchaseItem": bool(doc.get("is_purchase_item")),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
