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

target = frappe.db.get_value(
    "Employee",
    employee_id,
    ["name", "employee_name", "employment_type", "image"],
    as_dict=True,
)
if not target:
    frappe.throw("Person not found.")

allowed = has_role(MANAGER_ROLES)
if not allowed:
    caller = session_employee()
    if not caller or caller.get("employment_type") != "Casual":
        frappe.throw("Not permitted.")
    if target.get("employment_type") != "Casual":
        frappe.throw("Team leaders can only update casual crew.")
    if not leads_event_with(caller.get("name"), employee_id):
        frappe.throw("Not permitted.")

image = (frappe.form_dict.get("image") or "").strip()
if not image:
    frappe.throw("Take or choose a photo before saving.")
if (
    not image.startswith("/files/")
    and not image.startswith("/private/files/")
    and not image.startswith("http")
):
    frappe.throw("The photo could not be attached. Take it again.")
if len(image) > 500:
    frappe.throw("The photo address is too long.")

doc = frappe.get_doc("Employee", employee_id)
doc.image = image
doc.flags.ignore_permissions = True
doc.flags.ignore_mandatory = True
doc.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "name": doc.get("employee_name") or doc.name,
        "photo": doc.get("image"),
        "hasPhoto": bool(doc.get("image")),
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
