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


employee_id = (frappe.form_dict.get("id") or "").strip()
if not employee_id:
    frappe.throw("Choose a person.")

is_manager = has_role(MANAGER_ROLES)
target = frappe.db.get_value(
    "Employee",
    employee_id,
    [
        "name",
        "employee_name",
        "first_name",
        "last_name",
        "status",
        "employment_type",
        "cell_number",
        "custom_id_number",
        "image",
        "user_id",
        "custom_location",
        "personal_email",
    ],
    as_dict=True,
)
if not target:
    frappe.throw("Person not found.")

if not is_manager:
    caller = session_employee()
    if not caller or caller.get("employment_type") != "Casual":
        frappe.throw("Not permitted.")
    if not leads_event_with(caller.get("name"), employee_id):
        frappe.throw("Not permitted.")
    if target.get("employment_type") != "Casual":
        frappe.throw("Team leaders can only edit casual crew.")

username = None
has_account = bool(target.get("user_id"))
if has_account:
    username = frappe.db.get_value("User", target.get("user_id"), "username")

photo = target.get("image") or None
frappe.flags.result = {
    "ok": True,
    "data": {
        "id": target.get("name"),
        "name": target.get("employee_name") or target.get("name"),
        "firstName": target.get("first_name"),
        "lastName": target.get("last_name"),
        "status": target.get("status"),
        "employmentType": target.get("employment_type") or "Casual",
        "phone": target.get("cell_number"),
        "idNumber": target.get("custom_id_number"),
        "photo": photo,
        "hasPhoto": bool(photo),
        "hasAccount": has_account,
        "userId": target.get("user_id"),
        "username": username,
        "email": target.get("personal_email"),
        "location": target.get("custom_location"),
        "canManageCrew": is_manager,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
