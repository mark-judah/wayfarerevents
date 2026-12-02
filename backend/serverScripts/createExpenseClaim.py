employee = frappe.db.get_value(
    "Employee",
    {"user_id": frappe.session.user},
    ["name", "employee_name", "company", "expense_approver"],
    as_dict=True,
)
if not employee:
    frappe.throw("No Employee record is linked to this account.")

project = (frappe.form_dict.get("project") or "").strip()
expense_type = (frappe.form_dict.get("expense_type") or "").strip()
amount_raw = frappe.form_dict.get("amount")
description = (frappe.form_dict.get("description") or "").strip()
date_raw = (frappe.form_dict.get("date") or "").strip()

if not project:
    frappe.throw("Choose the event this expense belongs to.")
if not expense_type:
    frappe.throw("Choose an expense type.")
if not frappe.db.exists("Expense Claim Type", expense_type):
    frappe.throw("That expense type does not exist.")

amount = frappe.utils.flt(amount_raw)
if amount <= 0:
    frappe.throw("Enter an amount greater than zero.")
if amount > 10000000:
    frappe.throw("That amount is too large for a single claim.")

if not frappe.db.exists(
    "Event Crew Member",
    {"parent": project, "parenttype": "Project", "employee": employee.get("name")},
):
    frappe.throw("You can only claim against an event you are assigned to.")

if len(description) > 500:
    description = description[:500]

today = frappe.utils.today()
if date_raw:
    try:
        expense_date = str(frappe.utils.getdate(date_raw))
    except Exception:
        frappe.throw("Enter a valid expense date.")
else:
    expense_date = today
if expense_date > today:
    frappe.throw("Expense date cannot be in the future.")

company = employee.get("company")
if not company:
    frappe.throw("Your employee record has no company.")

currency = frappe.db.get_value("Company", company, "default_currency") or "KES"
project_cost_center = frappe.db.get_value("Project", project, "cost_center")

doc = frappe.new_doc("Expense Claim")
doc.employee = employee.get("name")
doc.posting_date = expense_date
doc.company = company
doc.currency = currency
doc.project = project
if project_cost_center:
    doc.cost_center = project_cost_center
if employee.get("expense_approver"):
    doc.expense_approver = employee.get("expense_approver")
doc.approval_status = "Draft"
doc.append(
    "expenses",
    {
        "expense_date": expense_date,
        "expense_type": expense_type,
        "description": description,
        "amount": amount,
        "project": project,
        "cost_center": project_cost_center,
    },
)
doc.flags.ignore_permissions = True
doc.insert()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "project": project,
        "postingDate": expense_date,
        "status": doc.get("status"),
        "approvalStatus": doc.get("approval_status"),
        "docstatus": frappe.utils.cint(doc.docstatus),
        "claimed": frappe.utils.flt(doc.get("total_claimed_amount")),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
