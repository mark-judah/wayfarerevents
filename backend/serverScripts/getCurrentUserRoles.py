user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)

rows = frappe.get_all(
    "Has Role",
    filters={"parent": user, "parenttype": "User"},
    fields=["role"],
)

roles = []
for row in rows:
    role = row.get("role")
    if role:
        roles.append(role)

must_change = False
for field in frappe.get_meta("User").fields:
    if field.fieldname == "custom_must_change_password":
        must_change = bool(
            frappe.utils.cint(
                frappe.db.get_value("User", user, "custom_must_change_password")
            )
        )

frappe.flags.result = {
    "ok": True,
    "data": {
        "user": user,
        "fullName": frappe.get_fullname(user),
        "roles": roles,
        "mustChangePassword": must_change,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
