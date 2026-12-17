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
filters = {}
if customer:
    filters["party_name"] = customer

rows = frappe.get_all(
    "Quotation",
    filters=filters or None,
    fields=[
        "name",
        "quotation_to",
        "party_name",
        "customer_name",
        "transaction_date",
        "valid_till",
        "grand_total",
        "status",
        "docstatus",
        "creation",
    ],
    order_by="creation desc",
    limit_page_length=100,
)

data = []
for row in rows:
    if row.get("docstatus") == 2:
        continue
    data.append(
        {
            "id": row.get("name"),
            "customer": row.get("party_name"),
            "customerName": row.get("customer_name") or row.get("party_name"),
            "date": str(row.get("transaction_date")) if row.get("transaction_date") else None,
            "validTill": str(row.get("valid_till")) if row.get("valid_till") else None,
            "grandTotal": frappe.utils.flt(row.get("grand_total")),
            "status": row.get("status") or ("Draft" if row.get("docstatus") == 0 else None),
            "docstatus": row.get("docstatus"),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
