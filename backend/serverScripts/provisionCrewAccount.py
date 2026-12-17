# Administrator-only helper used by backend/provision_casual_accounts.py to
# create a phone-number login for one existing Casual employee. Idempotent.
# Frappe still applies its User creation throttle (60 per rolling hour).
if frappe.session.user != "Administrator":
    frappe.throw("Not permitted.")

employee_id = (frappe.form_dict.get("employee") or "").strip()
if not employee_id:
    frappe.throw("Choose an employee.")
if not frappe.db.exists("Employee", employee_id):
    frappe.throw("Employee not found.")

emp = frappe.db.get_value(
    "Employee",
    employee_id,
    ["name", "employee_name", "employment_type", "status", "cell_number", "user_id"],
    as_dict=True,
)
if emp.get("user_id"):
    frappe.flags.result = {
        "ok": True,
        "data": {
            "employee": employee_id,
            "userId": emp.get("user_id"),
            "created": False,
            "linked": True,
        },
        "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
    }
else:
    digits = ""
    for ch in str(emp.get("cell_number") or ""):
        if ch.isdigit():
            digits = digits + ch
    if digits.startswith("00"):
        digits = digits[2:]
    if digits.startswith("2540"):
        digits = "254" + digits[4:]
    if digits.startswith("254"):
        local = digits[3:]
    elif digits.startswith("0"):
        local = digits[1:]
    else:
        local = digits
    if len(local) != 9 or local[0] not in ("7", "1"):
        frappe.throw("Employee " + employee_id + " has a missing or invalid phone number.")
    digits = "254" + local
    email = digits + "@wayfarer.co.ke"

    user_name = frappe.db.get_value("User", email, "name")
    created = False
    if not user_name:
        words = str(emp.get("employee_name") or "").strip().split()
        first_name = words[0] if words else "Crew"
        last_name = " ".join(words[1:]) if len(words) > 1 else ""
        user_doc = frappe.get_doc(
            {
                "doctype": "User",
                "email": email,
                "username": digits,
                "mobile_no": "+" + digits,
                "first_name": first_name,
                "last_name": last_name,
                "enabled": 1,
                "user_type": "System User",
                "send_welcome_email": 0,
                "role_profile_name": "Casual",
                "roles": [{"role": "Casual"}, {"role": "Employee"}],
                "custom_must_change_password": 1,
                "new_password": digits,
            }
        )
        user_doc.flags.ignore_permissions = True
        user_doc.insert()
        user_name = user_doc.name
        created = True

    frappe.db.set_value("Employee", employee_id, "user_id", email)
    frappe.flags.result = {
        "ok": True,
        "data": {
            "employee": employee_id,
            "userId": user_name,
            "created": created,
            "linked": True,
        },
        "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
    }
