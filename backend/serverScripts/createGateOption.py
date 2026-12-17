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

kind = (frappe.form_dict.get("kind") or "").strip()
value = (frappe.form_dict.get("value") or "").strip()
if len(value) > 80:
    value = value[:80]
if not value:
    frappe.throw("Enter the new option.")

config = {
    "purpose": ("Gate Purpose", "purpose"),
    "contractor_service": ("Gate Contractor Service", "service"),
    "supplier_activity": ("Gate Supplier Activity", "activity"),
    "payment_mode": ("Gate Payment Mode", "mode"),
    "person_type": ("Gate Person Type", "person_type"),
    "tool": ("Gate Tool", "tool_name"),
    "event_type": ("Event Type", "event_type"),
    "vehicle_purpose": ("Vehicle Plan Purpose", "purpose"),
}
if kind not in config:
    frappe.throw("Unknown option type.")

doctype = config[kind][0]
field = config[kind][1]

existing = frappe.db.get_value(doctype, {field: value}, "name")
if existing:
    frappe.flags.result = {
        "ok": True,
        "data": {"value": existing, "created": False},
        "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
    }
else:
    doc = frappe.get_doc(
        {
            "doctype": doctype,
            field: value,
            "enabled": 1,
        }
    )
    doc.flags.ignore_permissions = True
    doc.insert()
    frappe.flags.result = {
        "ok": True,
        "data": {"value": doc.name, "created": True},
        "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
    }
