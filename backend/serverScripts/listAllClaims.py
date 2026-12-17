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

status_filter = (frappe.form_dict.get("status") or "all").strip()
event_filter = (frappe.form_dict.get("event") or "").strip()
search = (frappe.form_dict.get("q") or "").strip()
limit = 100

filters = {}
if event_filter:
    filters["project"] = event_filter

rows = frappe.get_all(
    "Expense Claim",
    filters=filters or None,
    fields=[
        "name",
        "employee",
        "employee_name",
        "project",
        "posting_date",
        "creation",
        "expense_approver",
        "status",
        "approval_status",
        "is_paid",
        "docstatus",
        "total_claimed_amount",
        "total_sanctioned_amount",
        "total_amount_reimbursed",
        "custom_shift",
        "custom_attendance",
        "cost_center",
        "company",
    ],
    order_by="posting_date desc, name desc",
    limit_page_length=300,
)

claim_names = []
project_ids = []
for row in rows:
    claim_names.append(row.get("name"))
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

payments_by_claim = {}
if claim_names:
    refs = frappe.get_all(
        "Payment Entry Reference",
        filters={
            "reference_doctype": "Expense Claim",
            "reference_name": ["in", claim_names],
        },
        fields=["reference_name", "parent"],
    )
    parent_names = []
    for ref in refs:
        parent = ref.get("parent")
        if parent and parent not in parent_names:
            parent_names.append(parent)
    entry_by_name = {}
    if parent_names:
        entries = frappe.get_all(
            "Payment Entry",
            filters={"name": ["in", parent_names], "docstatus": 1},
            fields=["name", "posting_date", "reference_no", "paid_amount", "mode_of_payment"],
        )
        for entry in entries:
            entry_by_name[entry.get("name")] = entry
    for ref in refs:
        entry = entry_by_name.get(ref.get("parent"))
        if entry:
            payments_by_claim[ref.get("reference_name")] = entry

data = []
needle = search.lower()
for row in rows:
    docstatus = frappe.utils.cint(row.get("docstatus"))
    approval = (row.get("approval_status") or "").strip()
    if docstatus == 0:
        display_status = "Pending"
    elif docstatus == 2:
        display_status = "Cancelled"
    elif approval == "Rejected":
        display_status = "Rejected"
    elif row.get("status") == "Paid":
        display_status = "Paid"
    else:
        display_status = "Awaiting payment"

    if status_filter != "all":
        mapping = {
            "pending": "Pending",
            "awaiting": "Awaiting payment",
            "paid": "Paid",
            "rejected": "Rejected",
            "cancelled": "Cancelled",
        }
        if mapping.get(status_filter.lower()) != display_status:
            continue

    employee_name = row.get("employee_name") or row.get("employee")
    project_id = row.get("project")
    project_name = project_names.get(project_id) if project_id else None
    if needle:
        haystack = " ".join(
            [
                str(row.get("name") or ""),
                str(employee_name or ""),
                str(row.get("employee") or ""),
                str(project_name or ""),
                str(project_id or ""),
            ]
        ).lower()
        if needle not in haystack:
            continue

    payment = payments_by_claim.get(row.get("name"), {})
    approver_id = row.get("expense_approver")
    approver_name = None
    if approver_id:
        approver_name = frappe.get_fullname(approver_id) or approver_id
    data.append(
        {
            "id": row.get("name"),
            "employee": row.get("employee"),
            "employeeName": employee_name,
            "project": project_id,
            "projectName": project_name,
            "date": str(row.get("posting_date")) if row.get("posting_date") else None,
            "createdAt": str(row.get("creation")) if row.get("creation") else None,
            "approvedBy": approver_name,
            "status": row.get("status"),
            "displayStatus": display_status,
            "approvalStatus": row.get("approval_status"),
            "docstatus": docstatus,
            "claimed": frappe.utils.flt(row.get("total_claimed_amount")),
            "sanctioned": frappe.utils.flt(row.get("total_sanctioned_amount")),
            "reimbursed": frappe.utils.flt(row.get("total_amount_reimbursed")),
            "shift": row.get("custom_shift"),
            "attendance": row.get("custom_attendance"),
            "paymentDate": str(payment.get("posting_date")) if payment.get("posting_date") else None,
            "paymentReference": payment.get("reference_no"),
            "paymentEntry": payment.get("name"),
            "modeOfPayment": payment.get("mode_of_payment"),
            "costCenter": row.get("cost_center"),
        }
    )
    if len(data) >= limit:
        break

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"status": status_filter, "event": event_filter or "all", "serverTime": frappe.utils.now_datetime().isoformat()},
}
