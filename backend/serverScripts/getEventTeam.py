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


event_id = (frappe.form_dict.get("event") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")

project = frappe.db.get_value(
    "Project",
    event_id,
    ["name", "project_name", "status", "expected_start_date", "expected_end_date", "custom_venue"],
    as_dict=True,
)
if not project:
    frappe.throw("Event not found.")

can_manage = has_role(MANAGER_ROLES)
caller = session_employee()
is_leader = False
if not can_manage:
    if not caller or caller.get("employment_type") != "Casual":
        frappe.throw("Not permitted.")
    is_leader = bool(
        frappe.db.exists(
            "Event Crew Member",
            {
                "parent": event_id,
                "parenttype": "Project",
                "employee": caller.get("name"),
                "is_team_leader": 1,
            },
        )
    )
    if not is_leader:
        frappe.throw("Only the team leader for this event can open the event team.")

crew_meta = frappe.get_meta("Event Crew Member")
has_leader_field = False
for field in crew_meta.fields:
    if field.fieldname == "is_team_leader":
        has_leader_field = True

has_shift_field = False
for field in crew_meta.fields:
    if field.fieldname == "shift":
        has_shift_field = True

crew_fields = ["employee", "employee_name", "role", "days", "rate", "amount"]
if has_leader_field:
    crew_fields.append("is_team_leader")
if has_shift_field:
    crew_fields.append("shift")

crew = frappe.get_all(
    "Event Crew Member",
    filters={"parent": event_id, "parenttype": "Project"},
    fields=crew_fields,
    order_by="idx asc",
)

employee_ids = []
for row in crew:
    employee = row.get("employee")
    if employee and employee not in employee_ids:
        employee_ids.append(employee)

employees_by_name = {}
if employee_ids:
    employees = frappe.get_all(
        "Employee",
        filters={"name": ["in", employee_ids]},
        fields=[
            "name",
            "employee_name",
            "employment_type",
            "cell_number",
            "custom_id_number",
            "image",
            "user_id",
            "status",
        ],
    )
    for employee in employees:
        employees_by_name[employee.get("name")] = employee

crew_data = []
for row in crew:
    employee_id = row.get("employee")
    info = employees_by_name.get(employee_id) or {}
    photo = info.get("image") or None
    is_team_leader = bool(row.get("is_team_leader")) if has_leader_field else False
    crew_data.append(
        {
            "employee": employee_id,
            "name": info.get("employee_name") or row.get("employee_name") or employee_id,
            "employmentType": info.get("employment_type") or "Casual",
            "phone": info.get("cell_number"),
            "idNumber": info.get("custom_id_number"),
            "photo": photo,
            "hasPhoto": bool(photo),
            "hasAccount": bool(info.get("user_id")),
            "status": info.get("status"),
            "role": row.get("role") or None,
            "shift": (row.get("shift") or "Day") if has_shift_field else "Day",
            "isTeamLeader": is_team_leader,
            "days": frappe.utils.flt(row.get("days")) if can_manage else None,
            "rate": frappe.utils.flt(row.get("rate")) if can_manage else None,
            "amount": frappe.utils.flt(row.get("amount")) if can_manage else None,
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": {
            "id": project.get("name"),
            "name": project.get("project_name") or project.get("name"),
            "status": project.get("status"),
            "startDate": str(project.get("expected_start_date"))
            if project.get("expected_start_date")
            else None,
            "endDate": str(project.get("expected_end_date"))
            if project.get("expected_end_date")
            else None,
            "venue": project.get("custom_venue"),
        },
        "viewer": {
            "canManageCrew": can_manage,
            "isTeamLeader": is_leader,
            "employeeId": caller.get("name") if caller else None,
            "employmentType": caller.get("employment_type") if caller else None,
        },
        "crew": crew_data,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
