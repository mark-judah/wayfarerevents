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


def clean(name, max_len=140):
    value = (frappe.form_dict.get(name) or "").strip()
    if len(value) > max_len:
        value = value[:max_len]
    return value


customer = clean("customer", 140)
if not customer:
    frappe.throw("Choose the customer.")
if not frappe.db.exists("Customer", customer):
    frappe.throw("Customer not found.")
customer_row = frappe.db.get_value(
    "Customer", customer, ["customer_name", "disabled"], as_dict=True
)
if customer_row and customer_row.get("disabled"):
    frappe.throw("That customer is disabled.")

amount = frappe.utils.flt(frappe.form_dict.get("amount"))
if amount <= 0:
    frappe.throw("Enter an amount greater than zero.")
if amount > 100000000:
    frappe.throw("That amount is too large for a single receipt.")

mode = clean("mode_of_payment", 80) or "M-Pesa"
if not frappe.db.exists("Mode of Payment", mode):
    frappe.throw("Choose a valid payment mode.")
reference = clean("reference_no", 140)
if mode != "Cash" and not reference:
    frappe.throw("Enter the payment reference for " + mode + ".")

posting_date = clean("posting_date", 20) or frappe.utils.today()
try:
    posting_date = str(frappe.utils.getdate(posting_date))
except Exception:
    frappe.throw("Enter a valid receipt date.")
if posting_date > frappe.utils.today():
    frappe.throw("The receipt date cannot be in the future.")

companies = frappe.get_all("Company", fields=["name"], limit_page_length=1)
if not companies:
    frappe.throw("No company is configured on this site.")
company = companies[0].get("name")
company_row = frappe.db.get_value(
    "Company",
    company,
    ["default_currency", "default_receivable_account"],
    as_dict=True,
)
currency = (company_row.get("default_currency") if company_row else None) or "KES"
paid_from = company_row.get("default_receivable_account") if company_row else None
if not paid_from:
    paid_from = "Debtors - WCL"
if not frappe.db.exists("Account", paid_from):
    frappe.throw("The receivables account was not found.")

paid_to = ""
mop_rows = frappe.get_all(
    "Mode of Payment Account",
    filters={"parent": mode, "company": company},
    fields=["default_account"],
    limit_page_length=1,
)
if mop_rows:
    paid_to = mop_rows[0].get("default_account") or ""
if not paid_to:
    fallback = {"Cash": "Cash - WCL", "M-Pesa": "M-Pesa - WCL"}
    paid_to = fallback.get(mode, "")
if not paid_to or not frappe.db.exists("Account", paid_to):
    frappe.throw("Could not find the account to receive into for " + mode + ".")
account_row = frappe.db.get_value(
    "Account", paid_to, ["is_group"], as_dict=True
)
if not account_row or account_row.get("is_group"):
    frappe.throw("The receiving account must be a ledger cash or bank account.")

invoice_id = clean("sales_invoice", 140)
references = []
allocated_total = 0.0
remaining = amount

if invoice_id:
    if not frappe.db.exists("Sales Invoice", invoice_id):
        frappe.throw("Sales invoice not found.")
    invoice = frappe.db.get_value(
        "Sales Invoice",
        invoice_id,
        ["name", "customer", "docstatus", "grand_total", "outstanding_amount", "due_date"],
        as_dict=True,
    )
    if invoice.get("docstatus") != 1:
        frappe.throw("Submit the sales invoice before recording a receipt against it.")
    if invoice.get("customer") != customer:
        frappe.throw("That invoice belongs to a different customer.")
    outstanding = frappe.utils.flt(invoice.get("outstanding_amount"))
    if outstanding <= 0.05:
        frappe.throw("This invoice has no outstanding balance.")
    if amount > outstanding + 0.005:
        frappe.throw("The amount is more than the outstanding balance on " + invoice_id + ".")
    allocated = amount
    if allocated > outstanding:
        allocated = outstanding
    references.append(
        {
            "reference_doctype": "Sales Invoice",
            "reference_name": invoice.get("name"),
            "due_date": str(invoice.get("due_date")) if invoice.get("due_date") else None,
            "total_amount": frappe.utils.flt(invoice.get("grand_total")),
            "outstanding_amount": outstanding,
            "allocated_amount": allocated,
            "exchange_rate": 1,
            "account": paid_from,
        }
    )
    allocated_total = allocated
    remaining = amount - allocated
else:
    open_invoices = frappe.get_all(
        "Sales Invoice",
        filters={
            "docstatus": 1,
            "customer": customer,
            "outstanding_amount": [">", 0.05],
        },
        fields=["name", "grand_total", "outstanding_amount", "due_date"],
        order_by="due_date asc, posting_date asc",
        limit_page_length=100,
    )
    for open_row in open_invoices:
        if remaining <= 0.005:
            break
        outstanding = frappe.utils.flt(open_row.get("outstanding_amount"))
        if outstanding <= 0.05:
            continue
        allocated = remaining
        if allocated > outstanding:
            allocated = outstanding
        references.append(
            {
                "reference_doctype": "Sales Invoice",
                "reference_name": open_row.get("name"),
                "due_date": str(open_row.get("due_date")) if open_row.get("due_date") else None,
                "total_amount": frappe.utils.flt(open_row.get("grand_total")),
                "outstanding_amount": outstanding,
                "allocated_amount": allocated,
                "exchange_rate": 1,
                "account": paid_from,
            }
        )
        allocated_total = allocated_total + allocated
        remaining = remaining - allocated

remarks = clean("remarks", 500)
if not remarks:
    remarks = "Customer receipt from the app"
    if reference:
        remarks = remarks + " · ref " + reference

payment = frappe.get_doc(
    {
        "doctype": "Payment Entry",
        "naming_series": "ACC-PAY-.YYYY.-",
        "payment_type": "Receive",
        "company": company,
        "posting_date": posting_date,
        "mode_of_payment": mode,
        "party_type": "Customer",
        "party": customer,
        "party_name": customer_row.get("customer_name") if customer_row else customer,
        "paid_from": paid_from,
        "paid_from_account_currency": currency,
        "paid_to": paid_to,
        "paid_to_account_currency": currency,
        "paid_amount": amount,
        "received_amount": amount,
        "source_exchange_rate": 1,
        "target_exchange_rate": 1,
        "reference_no": reference or None,
        "reference_date": posting_date if reference else None,
        "remarks": remarks,
        "references": references,
    }
)
payment.flags.ignore_permissions = True
payment.insert()
payment.submit()

allocated_list = []
for ref in references:
    allocated_list.append(
        {
            "invoice": ref.get("reference_name"),
            "allocated": frappe.utils.flt(ref.get("allocated_amount")),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": payment.name,
        "customer": customer,
        "customerName": customer_row.get("customer_name") if customer_row else customer,
        "amount": amount,
        "allocatedAmount": allocated_total,
        "unallocatedAmount": remaining,
        "date": posting_date,
        "mode": mode,
        "reference": reference or None,
        "paidTo": paid_to,
        "references": allocated_list,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
