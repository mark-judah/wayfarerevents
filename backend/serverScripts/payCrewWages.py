ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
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
    frappe.throw("Only the Project Manager can pay crew wages.")


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


event_id = clean("event", 140)
if not event_id:
    frappe.throw("Choose an event.")
if not frappe.db.exists("Project", event_id):
    frappe.throw("Event not found.")
project = frappe.db.get_value(
    "Project", event_id, ["name", "company", "cost_center"], as_dict=True
)

payroll_entry_name = clean("payroll_entry", 140)
if payroll_entry_name:
    if not frappe.db.exists("Payroll Entry", payroll_entry_name):
        frappe.throw("Payroll entry not found.")
    entry_project = frappe.db.get_value("Payroll Entry", payroll_entry_name, "project")
    if entry_project and entry_project != event_id:
        frappe.throw("That payroll entry belongs to a different event.")
else:
    rows = frappe.get_all(
        "Payroll Entry",
        filters={"project": event_id, "docstatus": 1},
        fields=["name"],
        order_by="creation desc",
        limit_page_length=1,
    )
    if not rows:
        frappe.throw("Run crew payroll for this event first.")
    payroll_entry_name = rows[0].get("name")

payable_account = "Casual Wages Payable - WCL"
owed_map = {}
if frappe.db.exists("Account", payable_account):
    gl_rows = frappe.get_all(
        "GL Entry",
        filters={
            "account": payable_account,
            "project": event_id,
            "party_type": "Employee",
            "is_cancelled": 0,
        },
        fields=["party", "debit", "credit"],
        limit_page_length=5000,
    )
    for gl in gl_rows:
        party = gl.get("party")
        if not party:
            continue
        owed_map[party] = owed_map.get(party, 0) + frappe.utils.flt(
            gl.get("credit")
        ) - frappe.utils.flt(gl.get("debit"))
total = 0
for employee in owed_map:
    if owed_map.get(employee) > 0.005:
        total = total + owed_map.get(employee)
if total <= 0.005:
    frappe.throw("All crew wages for this event are paid.")

paid_from = clean("paid_from", 140) or "M-Pesa - WCL"
if not frappe.db.exists("Account", paid_from):
    frappe.throw("The paying account was not found.")
account_row = frappe.db.get_value(
    "Account", paid_from, ["is_group", "account_type"], as_dict=True
)
if not account_row or account_row.get("is_group"):
    frappe.throw("Choose a ledger cash or bank account to pay from.")

reference = clean("reference_no", 140)
if not reference:
    frappe.throw("Enter the payment reference (M-Pesa bulk code or cheque number).")
pay_date = clean("payment_date", 20) or frappe.utils.today()
try:
    pay_date = str(frappe.utils.getdate(pay_date))
except Exception:
    frappe.throw("Enter a valid payment date.")
if pay_date > frappe.utils.today():
    frappe.throw("The payment date cannot be in the future.")

payroll_entry = frappe.get_doc("Payroll Entry", payroll_entry_name)
payroll_entry.flags.ignore_permissions = True
result = None
error_text = None
try:
    result = payroll_entry.make_bank_entry(for_withheld_salaries=0)
except Exception as exc:
    error_text = str(exc)[:200]
    try:
        result = payroll_entry.make_bank_entry()
    except Exception as exc2:
        error_text = str(exc2)[:200]
        result = None

je_name = None
if isinstance(result, dict):
    je_name = result.get("name")
elif isinstance(result, str):
    je_name = result
elif result:
    try:
        je_name = result.get("name")
    except Exception:
        je_name = None
if not je_name:
    rows = frappe.get_all(
        "Journal Entry",
        filters={"docstatus": 0, "voucher_type": "Bank Entry"},
        fields=["name"],
        order_by="creation desc",
        limit_page_length=1,
    )
    if rows:
        je_name = rows[0].get("name")
if not je_name:
    if error_text:
        frappe.throw("Payment journal could not be prepared: " + error_text)
    frappe.throw("Payment journal could not be prepared.")

journal = frappe.get_doc("Journal Entry", je_name)
journal.posting_date = pay_date
journal.cheque_no = reference
journal.cheque_date = pay_date
if "custom_payment_kind" in journal.as_dict():
    journal.custom_payment_kind = "Crew wages"
if "custom_event" in journal.as_dict():
    journal.custom_event = event_id
if "custom_amount" in journal.as_dict():
    journal.custom_amount = total
for account_line in journal.get("accounts") or []:
    if "project" in account_line.as_dict():
        account_line.project = event_id
    if "cost_center" in account_line.as_dict():
        account_line.cost_center = project.get("cost_center")
    if not account_line.get("party") and frappe.utils.flt(
        account_line.get("credit_in_account_currency")
    ) > 0:
        account_line.account = paid_from
journal.flags.ignore_permissions = True
journal.save()
journal.submit()

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": event_id,
        "payrollEntry": payroll_entry_name,
        "journalEntry": journal.name,
        "amount": total,
        "paymentDate": pay_date,
        "reference": reference,
        "paidFrom": paid_from,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
