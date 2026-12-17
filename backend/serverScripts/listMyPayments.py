user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)

employee = frappe.db.get_value(
    "Employee",
    {"user_id": user},
    ["name", "employee_name", "company"],
    as_dict=True,
)
if not employee:
    frappe.throw("No Employee record is linked to this account.")

employee_id = employee.get("name")
payments = []

claims = frappe.get_all(
    "Expense Claim",
    filters={"employee": employee_id, "docstatus": 1},
    fields=["name", "project", "posting_date", "status", "total_sanctioned_amount", "total_claimed_amount"],
    order_by="posting_date desc",
    limit_page_length=200,
)
claim_by_name = {}
claim_names = []
for claim in claims:
    claim_names.append(claim.get("name"))
    claim_by_name[claim.get("name")] = claim

claim_payments = []
if claim_names:
    refs = frappe.get_all(
        "Payment Entry Reference",
        filters={
            "reference_doctype": "Expense Claim",
            "reference_name": ["in", claim_names],
        },
        fields=["reference_name", "parent"],
    )
    parent_by_claim = {}
    parent_names = []
    for ref in refs:
        claim_name = ref.get("reference_name")
        parent = ref.get("parent")
        if claim_name and parent:
            parent_by_claim[claim_name] = parent
            if parent not in parent_names:
                parent_names.append(parent)
    if parent_names:
        entries = frappe.get_all(
            "Payment Entry",
            filters={"name": ["in", parent_names], "docstatus": 1, "payment_type": "Pay"},
            fields=[
                "name",
                "posting_date",
                "paid_amount",
                "mode_of_payment",
                "reference_no",
                "party",
            ],
            limit_page_length=200,
        )
        entry_by_name = {}
        for entry in entries:
            entry_by_name[entry.get("name")] = entry
        for claim_name in parent_by_claim:
            entry = entry_by_name.get(parent_by_claim.get(claim_name))
            if not entry:
                continue
            claim = claim_by_name.get(claim_name) or {}
            claim_payments.append(
                {
                    "id": entry.get("name"),
                    "document": claim_name,
                    "kind": "claim",
                    "label": "Expense claim",
                    "date": str(entry.get("posting_date")) if entry.get("posting_date") else None,
                    "amount": frappe.utils.flt(entry.get("paid_amount")),
                    "reference": entry.get("reference_no"),
                    "mode": entry.get("mode_of_payment"),
                    "eventId": claim.get("project"),
                    "eventName": None,
                    "status": claim.get("status"),
                }
            )

project_ids = []
for row in claim_payments:
    project = row.get("eventId")
    if project and project not in project_ids:
        project_ids.append(project)

journal_entries = frappe.get_all(
    "Journal Entry",
    filters={"docstatus": 1, "custom_payment_kind": "Crew wages"},
    fields=["name", "posting_date", "cheque_no", "custom_event", "custom_amount", "user_remark"],
    order_by="posting_date desc",
    limit_page_length=200,
)
journal_names = []
for row in journal_entries:
    journal_names.append(row.get("name"))
    project = row.get("custom_event")
    if project and project not in project_ids:
        project_ids.append(project)

wage_payments = []
if journal_names:
    lines = frappe.get_all(
        "Journal Entry Account",
        filters={
            "parent": ["in", journal_names],
            "parenttype": "Journal Entry",
            "party_type": "Employee",
            "party": employee_id,
            "account": "Casual Wages Payable - WCL",
        },
        fields=["parent", "debit", "credit", "project", "cost_center"],
        limit_page_length=500,
    )
    je_by_name = {}
    for row in journal_entries:
        je_by_name[row.get("name")] = row
    line_totals = {}
    line_projects = {}
    for line in lines:
        parent = line.get("parent")
        amount = frappe.utils.flt(line.get("debit")) - frappe.utils.flt(line.get("credit"))
        line_totals[parent] = line_totals.get(parent, 0) + amount
        if line.get("project") and parent not in line_projects:
            line_projects[parent] = line.get("project")
    for je_name in journal_names:
        je = je_by_name.get(je_name) or {}
        amount = line_totals.get(je_name, 0)
        if amount <= 0.005:
            continue
        project = line_projects.get(je_name) or je.get("custom_event")
        if project and project not in project_ids:
            project_ids.append(project)
        wage_payments.append(
            {
                "id": je_name,
                "document": je_name,
                "kind": "wages",
                "label": "Crew wages",
                "date": str(je.get("posting_date")) if je.get("posting_date") else None,
                "amount": amount,
                "reference": je.get("cheque_no"),
                "mode": "M-Pesa / Bank",
                "eventId": project,
                "eventName": None,
                "status": "Paid",
            }
        )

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

for row in claim_payments:
    row["eventName"] = project_names.get(row.get("eventId")) if row.get("eventId") else None
    payments.append(row)
for row in wage_payments:
    row["eventName"] = project_names.get(row.get("eventId")) if row.get("eventId") else None
    payments.append(row)

payments.sort(
    key=lambda item: ((item.get("date") or ""), (item.get("id") or "")), reverse=True
)

frappe.flags.result = {
    "ok": True,
    "data": {
        "employee": {
            "id": employee.get("name"),
            "name": employee.get("employee_name") or employee.get("name"),
        },
        "payments": payments,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
