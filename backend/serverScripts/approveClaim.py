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
    frappe.throw("Only the Project Manager or Director can approve expense claims.")

claim_id = (frappe.form_dict.get("id") or "").strip()
if not claim_id:
    frappe.throw("Choose a claim.")

if not frappe.db.exists("Expense Claim", claim_id):
    frappe.throw("Claim not found.")

doc = frappe.get_doc("Expense Claim", claim_id)
doc.flags.ignore_permissions = True

if doc.docstatus == 2:
    frappe.throw("This claim is cancelled.")

if doc.docstatus == 1:
    if doc.get("approval_status") != "Approved":
        frappe.throw("This claim is already submitted and is not approved.")
    # Idempotent retry: report the submitted claim instead of posting twice.
    summary = frappe.db.get_value(
        "Expense Claim",
        claim_id,
        ["status", "approval_status", "docstatus"],
        as_dict=True,
    )
    frappe.flags.result = {
        "ok": True,
        "data": {
            "id": claim_id,
            "status": summary.get("status"),
            "approvalStatus": summary.get("approval_status"),
            "docstatus": frappe.utils.cint(summary.get("docstatus")),
            "alreadyApproved": True,
        },
        "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
    }
else:
    if doc.get("approval_status") == "Rejected":
        frappe.throw("This claim was rejected and cannot be approved.")

    # Approve the full claim unless a sanctioned amount was set explicitly.
    for expense in doc.get("expenses"):
        if frappe.utils.flt(expense.get("sanctioned_amount")) <= 0:
            expense.sanctioned_amount = frappe.utils.flt(expense.get("amount"))

    doc.approval_status = "Approved"
    doc.expense_approver = frappe.session.user
    doc.submit()

    summary = frappe.db.get_value(
        "Expense Claim",
        claim_id,
        ["status", "approval_status", "docstatus"],
        as_dict=True,
    )
    frappe.flags.result = {
        "ok": True,
        "data": {
            "id": claim_id,
            "status": summary.get("status"),
            "approvalStatus": summary.get("approval_status"),
            "docstatus": frappe.utils.cint(summary.get("docstatus")),
            "alreadyApproved": False,
        },
        "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
    }
