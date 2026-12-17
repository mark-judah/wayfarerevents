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
or_filters = []
if search:
    pattern = "%" + search + "%"
    or_filters = [
        ["customer_name", "like", pattern],
        ["name", "like", pattern],
        ["mobile_no", "like", pattern],
        ["email_id", "like", pattern],
    ]
rows = frappe.get_all(
    "Customer",
    or_filters=or_filters or None,
    fields=["name", "customer_name", "customer_type", "customer_group", "mobile_no", "email_id", "disabled"],
    order_by="customer_name asc",
    limit_page_length=200,
)
data = []
for row in rows:
    data.append(
        {
            "id": row.get("name"),
            "name": row.get("customer_name") or row.get("name"),
            "customerType": row.get("customer_type"),
            "group": row.get("customer_group"),
            "phone": row.get("mobile_no"),
            "email": row.get("email_id"),
            "disabled": bool(row.get("disabled")),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
