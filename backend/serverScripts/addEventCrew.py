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
employee_id = (frappe.form_dict.get("employee") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")
if not employee_id:
    frappe.throw("Choose the person to add.")

if not frappe.db.exists("Project", event_id):
    frappe.throw("Event not found.")

is_manager = has_role(MANAGER_ROLES)
if not is_manager:
    caller = session_employee()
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
        frappe.throw("Only a team leader for this event can add crew.")

target = frappe.db.get_value(
    "Employee",
    employee_id,
    ["name", "employee_name", "status", "employment_type"],
    as_dict=True,
)
if not target:
    frappe.throw("Person not found.")
if target.get("status") != "Active":
    frappe.throw("That person is not an active employee.")
if not is_manager and target.get("employment_type") != "Casual":
    frappe.throw("Team leaders can only add casual crew.")

project = frappe.get_doc("Project", event_id)
for row in project.get("custom_event_crew") or []:
    if row.get("employee") == employee_id:
        frappe.throw("This person is already on the event team.")

project.append(
    "custom_event_crew",
    {
        "employee": employee_id,
        "employee_name": target.get("employee_name") or employee_id,
        "role": "",
        "days": 1,
        "rate": 0,
        "amount": 0,
        "is_team_leader": 0,
    },
)
project.flags.ignore_permissions = True
project.flags.ignore_mandatory = True
project.save()

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": event_id,
        "employee": employee_id,
        "name": target.get("employee_name") or employee_id,
        "employmentType": target.get("employment_type") or "Casual",
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
