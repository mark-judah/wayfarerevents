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
    caller = frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employment_type"],
        as_dict=True,
    )
    if (
        caller
        and caller.get("employment_type") == "Casual"
        and frappe.db.exists(
            "Event Crew Member",
            {
                "parenttype": "Project",
                "employee": caller.get("name"),
                "is_team_leader": 1,
            },
        )
    ):
        allowed = True
if not allowed:
    frappe.throw("Not permitted.")

search = (frappe.form_dict.get("q") or "").strip()
item_group = (frappe.form_dict.get("item_group") or "").strip()
exact_code = (frappe.form_dict.get("code") or "").strip()
filters = {}
if exact_code:
    filters["name"] = exact_code
if item_group:
    filters["item_group"] = item_group
if str(frappe.form_dict.get("sales_only") or "").lower() in ("1", "true", "yes"):
    filters["is_sales_item"] = 1
    filters["disabled"] = 0
or_filters = []
if search:
    pattern = "%" + search + "%"
    or_filters = [
        ["item_name", "like", pattern],
        ["item_code", "like", pattern],
        ["name", "like", pattern],
    ]
rows = frappe.get_all(
    "Item",
    filters=filters or None,
    or_filters=or_filters or None,
    fields=[
        "name",
        "item_code",
        "item_name",
        "item_group",
        "stock_uom",
        "standard_rate",
        "is_stock_item",
        "is_sales_item",
        "is_purchase_item",
        "disabled",
    ],
    order_by="item_name asc",
    limit_page_length=200,
)
data = []
for row in rows:
    data.append(
        {
            "id": row.get("name"),
            "itemCode": row.get("item_code") or row.get("name"),
            "name": row.get("item_name") or row.get("item_code") or row.get("name"),
            "itemGroup": row.get("item_group"),
            "uom": row.get("stock_uom"),
            "standardRate": frappe.utils.flt(row.get("standard_rate")),
            "isStockItem": bool(row.get("is_stock_item")),
            "isSalesItem": bool(row.get("is_sales_item")),
            "isPurchaseItem": bool(row.get("is_purchase_item")),
            "disabled": bool(row.get("disabled")),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
