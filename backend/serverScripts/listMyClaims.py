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
        "creation",
        "expense_approver",
        "status",
        "approval_status",
        "docstatus",
        "total_claimed_amount",
        "total_sanctioned_amount",
        "total_amount_reimbursed",
        "custom_shift",
        "custom_attendance",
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

claim_names = [claim.get("name") for claim in claims]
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

rows = []
for claim in claims:
    project = claim.get("project")
    payment = payments_by_claim.get(claim.get("name"), {})
    approver_id = claim.get("expense_approver")
    approver_name = None
    if approver_id:
        approver_name = frappe.get_fullname(approver_id) or approver_id
    rows.append(
        {
            "id": claim.get("name"),
            "project": project,
            "projectName": project_names.get(project) or project,
            "date": str(claim.get("posting_date")) if claim.get("posting_date") else None,
            "createdAt": str(claim.get("creation")) if claim.get("creation") else None,
            "approvedBy": approver_name,
            "status": claim.get("status"),
            "approvalStatus": claim.get("approval_status"),
            "docstatus": frappe.utils.cint(claim.get("docstatus")),
            "claimed": frappe.utils.flt(claim.get("total_claimed_amount")),
            "sanctioned": frappe.utils.flt(claim.get("total_sanctioned_amount")),
            "reimbursed": frappe.utils.flt(claim.get("total_amount_reimbursed")),
            "shift": claim.get("custom_shift"),
            "attendance": claim.get("custom_attendance"),
            "paymentDate": str(payment.get("posting_date")) if payment.get("posting_date") else None,
            "paymentReference": payment.get("reference_no"),
            "paymentEntry": payment.get("name"),
            "modeOfPayment": payment.get("mode_of_payment"),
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
