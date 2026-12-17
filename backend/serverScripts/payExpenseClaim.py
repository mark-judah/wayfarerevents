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
    frappe.throw("Only the Project Manager can pay expense claims.")


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


claim_id = clean("id", 140)
if not claim_id:
    frappe.throw("Choose a claim.")
if not frappe.db.exists("Expense Claim", claim_id):
    frappe.throw("Claim not found.")

claim = frappe.get_doc("Expense Claim", claim_id)
if claim.docstatus != 1:
    frappe.throw("Approve the claim before paying it.")
if claim.get("status") == "Paid":
    frappe.throw("This claim is already paid.")
if claim.get("approval_status") != "Approved":
    frappe.throw("This claim is not approved.")

amount = frappe.utils.flt(claim.get("total_sanctioned_amount"))
if amount <= 0:
    amount = frappe.utils.flt(claim.get("total_claimed_amount"))
if amount <= 0:
    frappe.throw("This claim has no amount to pay.")

company = claim.get("company")
currency = claim.get("currency") or frappe.db.get_value("Company", company, "default_currency") or "KES"
payable_account = claim.get("payable_account") or "Expense Claims Payable - WCL"
if not frappe.db.exists("Account", payable_account):
    frappe.throw("The Expense Claims Payable account was not found.")
if not frappe.db.exists("Account", payable_account):
    frappe.throw("The Expense Claims Payable account was not found.")

mode = clean("mode_of_payment", 80) or "Cash"
if not frappe.db.exists("Mode of Payment", mode):
    frappe.throw("Choose a valid payment mode.")
paid_from = clean("paid_from", 140)
if not paid_from:
    rows = frappe.get_all(
        "Mode of Payment Account",
        filters={"parent": mode, "company": company},
        fields=["default_account"],
        limit_page_length=1,
    )
    if rows:
        paid_from = rows[0].get("default_account") or ""
if not paid_from:
    defaults = {"Cash": "Cash - WCL", "M-Pesa": "M-Pesa - WCL"}
    paid_from = defaults.get(mode, "")
if not paid_from or not frappe.db.exists("Account", paid_from):
    frappe.throw("Could not find the account to pay from for " + mode + ".")
account_row = frappe.db.get_value(
    "Account", paid_from, ["is_group", "account_type"], as_dict=True
)
if not account_row or account_row.get("is_group"):
    frappe.throw("The paying account must be a ledger cash or bank account.")

pay_date = clean("payment_date", 20) or frappe.utils.today()
try:
    pay_date = str(frappe.utils.getdate(pay_date))
except Exception:
    frappe.throw("Enter a valid payment date.")
if pay_date > frappe.utils.today():
    frappe.throw("The payment date cannot be in the future.")

reference = clean("reference_no", 140)
if mode != "Cash" and not reference:
    frappe.throw("Enter the payment reference for " + mode + ".")

payment = frappe.get_doc(
    {
        "doctype": "Payment Entry",
        "naming_series": "ACC-PAY-.YYYY.-",
        "payment_type": "Pay",
        "company": company,
        "posting_date": pay_date,
        "mode_of_payment": mode,
        "party_type": "Employee",
        "party": claim.get("employee"),
        "party_name": claim.get("employee_name"),
        "paid_from": paid_from,
        "paid_from_account_currency": currency,
        "paid_to": payable_account,
        "paid_to_account_currency": currency,
        "paid_amount": amount,
        "received_amount": amount,
        "source_exchange_rate": 1,
        "target_exchange_rate": 1,
        "reference_no": reference or None,
        "reference_date": pay_date if reference else None,
        "cost_center": claim.get("cost_center"),
        "project": claim.get("project"),
        "remarks": "Expense Claim " + claim.name + " paid from the app",
        "references": [
            {
                "reference_doctype": "Expense Claim",
                "reference_name": claim.name,
                "total_amount": amount,
                "outstanding_amount": amount,
                "allocated_amount": amount,
                "exchange_rate": 1,
            }
        ],
    }
)
payment.flags.ignore_permissions = True
payment.insert()
payment.submit()

claim.reload()
if claim.get("status") != "Paid":
    reimbursed = frappe.utils.flt(claim.get("total_amount_reimbursed")) + amount
    sanctioned = frappe.utils.flt(claim.get("total_sanctioned_amount")) or frappe.utils.flt(
        claim.get("total_claimed_amount")
    )
    new_status = "Paid" if reimbursed >= sanctioned - 0.005 else "Partially Paid"
    frappe.db.set_value(
        "Expense Claim",
        claim.name,
        {"total_amount_reimbursed": reimbursed, "status": new_status},
    )
    claim.reload()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": claim.name,
        "paymentEntry": payment.name,
        "claimStatus": claim.get("status"),
        "amount": amount,
        "paymentDate": pay_date,
        "reference": reference or None,
        "modeOfPayment": mode,
        "paidFrom": paid_from,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
