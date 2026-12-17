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

customer = (frappe.form_dict.get("customer") or "").strip()
filters = {}
if customer:
    filters["customer"] = customer

rows = frappe.get_all(
    "Sales Order",
    filters=filters or None,
    fields=[
        "name",
        "customer",
        "customer_name",
        "transaction_date",
        "delivery_date",
        "grand_total",
        "status",
        "docstatus",
        "project",
        "cost_center",
        "per_billed",
        "billing_status",
        "creation",
    ],
    order_by="creation desc",
    limit_page_length=100,
)

project_ids = []
for row in rows:
    pid = row.get("project")
    if pid and pid not in project_ids:
        project_ids.append(pid)
project_names = {}
if project_ids:
    for project in frappe.get_all(
        "Project",
        filters={"name": ["in", project_ids]},
        fields=["name", "project_name"],
        limit_page_length=200,
    ):
        project_names[project.get("name")] = project.get("project_name")

data = []
for row in rows:
    if row.get("docstatus") == 2:
        continue
    data.append(
        {
            "id": row.get("name"),
            "customer": row.get("customer"),
            "customerName": row.get("customer_name") or row.get("customer"),
            "date": str(row.get("transaction_date")) if row.get("transaction_date") else None,
            "deliveryDate": str(row.get("delivery_date")) if row.get("delivery_date") else None,
            "grandTotal": frappe.utils.flt(row.get("grand_total")),
            "status": row.get("status") or ("Draft" if row.get("docstatus") == 0 else None),
            "docstatus": row.get("docstatus"),
            "project": row.get("project"),
            "projectName": project_names.get(row.get("project")),
            "costCenter": row.get("cost_center"),
            "perBilled": frappe.utils.flt(row.get("per_billed")),
            "billingStatus": row.get("billing_status"),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
