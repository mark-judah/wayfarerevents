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

frappe.flags.result = {
    "ok": True,
    "data": {
        "user": user,
        "fullName": frappe.get_fullname(user),
        "roles": roles,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
