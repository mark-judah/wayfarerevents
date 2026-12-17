MANAGER_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Event Manager",
    "Wayfarer Event Manager",
    "HR Manager",
    "HR User",
)
EMAIL_DOMAIN = "wayfarer.co.ke"

user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)


def has_role(names):
    if user == "Administrator":
        return True
    for row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        if row.get("role") in names:
            return True
    return False


def normalize_phone(raw):
    digits = ""
    for character in str(raw or ""):
        if character >= "0" and character <= "9":
            digits = digits + character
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
    if len(local) != 9:
        return None
    if local[0] not in ("7", "1"):
        return None
    return "+254" + local


def session_employee():
    return frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employee_name", "employment_type", "status"],
        as_dict=True,
    )


def leads_event_with(leader_id, target_id):
    leader_rows = frappe.get_all(
        "Event Crew Member",
        filters={"parenttype": "Project", "employee": leader_id, "is_team_leader": 1},
        fields=["parent"],
    )
    for row in leader_rows:
        if frappe.db.exists(
            "Event Crew Member",
            {"parent": row.get("parent"), "parenttype": "Project", "employee": target_id},
        ):
            return True
    return False


def make_user(employee_doc, digits, phone):
    email = digits + "@" + EMAIL_DOMAIN
    payload = {
        "doctype": "User",
        "email": email,
        "first_name": employee_doc.first_name or (employee_doc.employee_name or "Crew").split(" ")[0],
        "last_name": employee_doc.last_name or "",
        "enabled": 1,
        "user_type": "System User",
        "send_welcome_email": 0,
        "username": digits,
        "mobile_no": phone,
        "custom_must_change_password": 1,
        "new_password": digits,
    }
    if frappe.db.exists("Role Profile", "Casual"):
        payload["role_profile_name"] = "Casual"
    new_user = frappe.get_doc(payload)
    new_user.append("roles", {"role": "Casual"})
    new_user.append("roles", {"role": "Employee"})
    new_user.flags.ignore_permissions = True
    frappe.flags.in_import = True
    try:
        new_user.insert()
    finally:
        frappe.flags.in_import = False
    return new_user.name


employee_id = (frappe.form_dict.get("id") or "").strip()
if not employee_id:
    frappe.throw("Choose a person.")

target = frappe.db.get_value(
    "Employee",
    employee_id,
    ["name", "employee_name", "first_name", "last_name", "employment_type", "cell_number", "user_id"],
    as_dict=True,
)
if not target:
    frappe.throw("Person not found.")

is_manager = has_role(MANAGER_ROLES)
if not is_manager:
    caller = session_employee()
    if not caller or caller.get("employment_type") != "Casual":
        frappe.throw("Not permitted.")
    if target.get("employment_type") != "Casual":
        frappe.throw("Team leaders can only reset passwords for casual crew.")
    if not leads_event_with(caller.get("name"), employee_id):
        frappe.throw("Not permitted.")

phone = normalize_phone(target.get("cell_number"))
if not phone:
    frappe.throw("Add a valid Kenyan phone number to this profile before resetting the password.")

digits = phone[1:]
email = digits + "@" + EMAIL_DOMAIN
user_name = target.get("user_id")
conflict = frappe.db.get_value("User", {"username": digits}, "name")
if conflict and conflict != user_name:
    frappe.throw("Another account already uses this phone number.")

if not user_name:
    if frappe.db.exists("User", email):
        frappe.throw("An account already exists for this phone number.")
    doc = frappe.get_doc("Employee", employee_id)
    user_name = make_user(doc, digits, phone)
    doc.user_id = user_name
    doc.flags.ignore_permissions = True
    doc.save()

linked = frappe.get_doc("User", user_name)
linked.username = digits
linked.mobile_no = phone
linked.custom_must_change_password = 1
linked.new_password = digits
linked.flags.ignore_permissions = True
linked.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": employee_id,
        "name": target.get("employee_name") or employee_id,
        "phone": phone,
        "username": digits,
        "mustChangePassword": True,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
