employee = frappe.db.get_value(
    "Employee",
    {"user_id": frappe.session.user},
    ["name", "employee_name", "company"],
    as_dict=True,
)
if not employee:
    frappe.throw("No Employee record is linked to this account.")

claims = frappe.get_all(
    "Expense Claim",
    filters={"employee": employee.get("name")},
    fields=[
        "name",
        "project",
        "posting_date",
        "status",
        "approval_status",
        "docstatus",
        "total_claimed_amount",
        "total_sanctioned_amount",
        "total_amount_reimbursed",
    ],
    order_by="posting_date desc, name desc",
    limit_page_length=100,
)

project_ids = []
for claim in claims:
    project = claim.get("project")
    if project and project not in project_ids:
        project_ids.append(project)

project_names = {}
if project_ids:
    projects = frappe.get_all(
        "Project",
        filters={"name": ["in", project_ids]},
        fields=["name", "project_name"],
    )
    for project in projects:
        project_names[project.get("name")] = project.get("project_name")

rows = []
for claim in claims:
    project = claim.get("project")
    rows.append(
        {
            "id": claim.get("name"),
            "project": project,
            "projectName": project_names.get(project) or project,
            "date": str(claim.get("posting_date")) if claim.get("posting_date") else None,
            "status": claim.get("status"),
            "approvalStatus": claim.get("approval_status"),
            "docstatus": frappe.utils.cint(claim.get("docstatus")),
            "claimed": frappe.utils.flt(claim.get("total_claimed_amount")),
            "sanctioned": frappe.utils.flt(claim.get("total_sanctioned_amount")),
            "reimbursed": frappe.utils.flt(claim.get("total_amount_reimbursed")),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": {
        "employee": {
            "id": employee.get("name"),
            "name": employee.get("employee_name") or employee.get("name"),
            "company": employee.get("company"),
        },
        "claims": rows,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
