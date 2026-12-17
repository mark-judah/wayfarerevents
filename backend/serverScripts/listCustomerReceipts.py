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

customer = (frappe.form_dict.get("customer") or "").strip()
filters = {"docstatus": 1, "payment_type": "Receive", "party_type": "Customer"}
if customer:
    filters["party"] = customer

rows = frappe.get_all(
    "Payment Entry",
    filters=filters,
    fields=[
        "name",
        "party",
        "party_name",
        "posting_date",
        "paid_amount",
        "received_amount",
        "mode_of_payment",
        "reference_no",
        "remarks",
        "paid_to",
        "creation",
    ],
    order_by="creation desc",
    limit_page_length=100,
)

data = []
for row in rows:
    data.append(
        {
            "id": row.get("name"),
            "customer": row.get("party"),
            "customerName": row.get("party_name") or row.get("party"),
            "date": str(row.get("posting_date")) if row.get("posting_date") else None,
            "amount": frappe.utils.flt(row.get("paid_amount")),
            "mode": row.get("mode_of_payment") or row.get("paid_to"),
            "reference": row.get("reference_no"),
            "remarks": row.get("remarks"),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
