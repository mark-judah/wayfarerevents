user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)

present = False
for field in frappe.get_meta("User").fields:
    if field.fieldname == "custom_must_change_password":
        present = True

if present:
    frappe.db.set_value("User", user, "custom_must_change_password", 0)

frappe.flags.result = {
    "ok": True,
    "data": {"ok": True},
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
