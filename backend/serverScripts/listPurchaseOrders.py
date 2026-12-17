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
status_filter = (frappe.form_dict.get("status") or "all").strip()
filters = {}
if status_filter in ("Draft", "To Receive and Bill", "To Bill", "To Receive", "Completed"):
    filters["status"] = status_filter
if (frappe.form_dict.get("event") or "").strip():
    filters["project"] = (frappe.form_dict.get("event") or "").strip()
or_filters = []
if search:
    pattern = "%" + search + "%"
    or_filters = [
        ["name", "like", pattern],
        ["supplier_name", "like", pattern],
        ["supplier", "like", pattern],
    ]
rows = frappe.get_all(
    "Purchase Order",
    filters=filters or None,
    or_filters=or_filters or None,
    fields=[
        "name",
        "supplier",
        "supplier_name",
        "transaction_date",
        "schedule_date",
        "grand_total",
        "currency",
        "status",
        "project",
        "cost_center",
        "docstatus",
        "remarks",
    ],
    order_by="transaction_date desc, name desc",
    limit_page_length=200,
)
project_ids = []
for row in rows:
    project = row.get("project")
    if project and project not in project_ids:
        project_ids.append(project)
project_names = {}
if project_ids:
    projects = frappe.get_all(
        "Project",
        filters={"name": ["in", project_ids]},
        fields=["name", "project_name"],
        limit_page_length=200,
    )
    for project in projects:
        project_names[project.get("name")] = project.get("project_name") or project.get("name")

data = []
for row in rows:
    project_id = row.get("project")
    data.append(
        {
            "id": row.get("name"),
            "supplier": row.get("supplier"),
            "supplierName": row.get("supplier_name") or row.get("supplier"),
            "date": str(row.get("transaction_date")) if row.get("transaction_date") else None,
            "scheduleDate": str(row.get("schedule_date")) if row.get("schedule_date") else None,
            "amount": frappe.utils.flt(row.get("grand_total")),
            "currency": row.get("currency"),
            "status": row.get("status"),
            "project": project_id,
            "eventName": project_names.get(project_id) if project_id else None,
            "costCenter": row.get("cost_center"),
            "docstatus": frappe.utils.cint(row.get("docstatus")),
            "remarks": row.get("remarks"),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
