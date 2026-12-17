ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Security",
    "Wayfarer Security",
    "Guard",
    "Wayfarer Guard",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
    "Wayfarer Finance",
    "Finance",
    "Accounts Manager",
    "Accounts User",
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
        "vehicleTypes": values_of("Vehicle Type", "vehicle_type_name")
        if frappe.db.exists("DocType", "Vehicle Type")
        else [],
        "personTypes": values_of("Gate Person Type", "person_type")
        if frappe.db.exists("DocType", "Gate Person Type")
        else ["Visitor", "Supplier", "Contractor", "Staff", "Casual", "Company Vehicle"],
        "tools": values_of("Gate Tool", "tool_name")
        if frappe.db.exists("DocType", "Gate Tool")
        else [],
        "eventTypes": values_of("Event Type", "event_type")
        if frappe.db.exists("DocType", "Event Type")
        else [],
        "vehiclePurposes": values_of("Vehicle Plan Purpose", "purpose")
        if frappe.db.exists("DocType", "Vehicle Plan Purpose")
        else [],
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
