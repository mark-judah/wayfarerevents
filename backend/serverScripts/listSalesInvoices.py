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
outstanding_only = str(frappe.form_dict.get("outstanding_only") or "").lower() in ("1", "true", "yes")
filters = {}
if customer:
    filters["customer"] = customer

rows = frappe.get_all(
    "Sales Invoice",
    filters=filters or None,
    fields=[
        "name",
        "customer",
        "customer_name",
        "posting_date",
        "due_date",
        "grand_total",
        "outstanding_amount",
        "status",
        "docstatus",
        "project",
        "cost_center",
        "remarks",
        "creation",
    ],
    order_by="creation desc",
    limit_page_length=200,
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
    outstanding = frappe.utils.flt(row.get("outstanding_amount"))
    if outstanding_only and (row.get("docstatus") != 1 or outstanding <= 0.05):
        continue
    data.append(
        {
            "id": row.get("name"),
            "customer": row.get("customer"),
            "customerName": row.get("customer_name") or row.get("customer"),
            "date": str(row.get("posting_date")) if row.get("posting_date") else None,
            "dueDate": str(row.get("due_date")) if row.get("due_date") else None,
            "grandTotal": frappe.utils.flt(row.get("grand_total")),
            "outstandingAmount": outstanding,
            "status": row.get("status") or ("Draft" if row.get("docstatus") == 0 else None),
            "docstatus": row.get("docstatus"),
            "project": row.get("project"),
            "projectName": project_names.get(row.get("project")),
            "costCenter": row.get("cost_center"),
            "remarks": row.get("remarks"),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
