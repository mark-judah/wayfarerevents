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


def team_leader_for(employee_id, event_id):
    if not employee_id:
        return False
    if event_id:
        return bool(
            frappe.db.exists(
                "Event Crew Member",
                {
                    "parent": event_id,
                    "parenttype": "Project",
                    "employee": employee_id,
                    "is_team_leader": 1,
                },
            )
        )
    rows = frappe.get_all(
        "Event Crew Member",
        filters={
            "parenttype": "Project",
            "employee": employee_id,
            "is_team_leader": 1,
        },
        fields=["name"],
        limit_page_length=1,
    )
    return bool(rows)


event_id = (frappe.form_dict.get("event") or "").strip()
allowed = has_role(MANAGER_ROLES)
if not allowed:
    employee = session_employee()
    if not employee or employee.get("employment_type") != "Casual":
        frappe.throw("Not permitted.")
    if not team_leader_for(employee.get("name"), event_id):
        frappe.throw("Only a team leader for this event can look up crew by ID.")

id_number = (frappe.form_dict.get("id_number") or frappe.form_dict.get("id") or "").strip()
if len(id_number) < 7 or len(id_number) > 8:
    frappe.throw("Enter a valid Kenyan ID number (7 or 8 digits).")
for character in id_number:
    if character < "0" or character > "9":
        frappe.throw("Enter a valid Kenyan ID number (7 or 8 digits).")

rows = frappe.get_all(
    "Employee",
    filters={"custom_id_number": id_number},
    fields=[
        "name",
        "employee_name",
        "status",
        "employment_type",
        "cell_number",
        "custom_id_number",
        "image",
        "user_id",
    ],
    limit_page_length=1,
)

match = None
if rows:
    row = rows[0]
    image = row.get("image") or None
    match = {
        "id": row.get("name"),
        "name": row.get("employee_name") or row.get("name"),
        "status": row.get("status"),
        "employmentType": row.get("employment_type") or "Casual",
        "phone": row.get("cell_number"),
        "idNumber": row.get("custom_id_number"),
        "photo": image,
        "hasPhoto": bool(image),
        "hasAccount": bool(row.get("user_id")),
    }

frappe.flags.result = {
    "ok": True,
    "data": {"found": bool(match), "employee": match},
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
