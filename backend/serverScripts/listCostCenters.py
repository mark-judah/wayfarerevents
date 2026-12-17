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

search = (frappe.form_dict.get("q") or "").strip()
filters = {}
or_filters = []
if search:
    pattern = "%" + search + "%"
    or_filters = [["cost_center_name", "like", pattern], ["name", "like", pattern]]
if (frappe.form_dict.get("group") or "") == "groups":
    filters["is_group"] = 1
elif (frappe.form_dict.get("group") or "") == "leaf":
    filters["is_group"] = 0

rows = frappe.get_all(
    "Cost Center",
    filters=filters or None,
    or_filters=or_filters or None,
    fields=["name", "cost_center_name", "parent_cost_center", "is_group", "company", "disabled"],
    order_by="is_group desc, cost_center_name asc",
    limit_page_length=200,
)

data = []
for row in rows:
    data.append(
        {
            "id": row.get("name"),
            "name": row.get("cost_center_name") or row.get("name"),
            "fullName": row.get("name"),
            "parent": row.get("parent_cost_center"),
            "isGroup": bool(row.get("is_group")),
            "company": row.get("company"),
            "disabled": bool(row.get("disabled")),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
