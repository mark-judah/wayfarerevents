ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Security",
    "Wayfarer Security",
    "Guard",
    "Wayfarer Guard",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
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
    frappe.throw("Not permitted.")


def values_of(doctype, field):
    rows = frappe.get_all(
        doctype,
        filters={"enabled": 1},
        fields=[field],
        order_by=field + " asc",
        limit_page_length=200,
    )
    values = []
    for row in rows:
        value = row.get(field)
        if value:
            values.append(value)
    return values


frappe.flags.result = {
    "ok": True,
    "data": {
        "purposes": values_of("Gate Purpose", "purpose"),
        "contractorServices": values_of("Gate Contractor Service", "service"),
        "supplierActivities": values_of("Gate Supplier Activity", "activity"),
        "paymentModes": values_of("Gate Payment Mode", "mode"),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
