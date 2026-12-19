PLANNER_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
)

user = frappe.session.user
if not user or user == "Guest":
    frappe.throw("Not signed in.", frappe.AuthenticationError)

if not frappe.db.exists("DocType", "Vehicle Plan"):
    frappe.throw("Vehicle planning is not configured on this site.")

plan_id = (frappe.form_dict.get("id") or frappe.form_dict.get("plan") or "").strip()
if not plan_id:
    frappe.throw("Choose the vehicle plan to complete.")
if not frappe.db.exists("Vehicle Plan", plan_id):
    frappe.throw("Vehicle plan not found.")

plan_row = frappe.db.get_value(
    "Vehicle Plan",
    plan_id,
    ["name", "project", "status"],
    as_dict=True,
)
if not plan_row:
    frappe.throw("Vehicle plan not found.")
if plan_row.get("status") == "Cancelled":
    frappe.throw("A cancelled vehicle plan cannot be completed.")

is_planner = user == "Administrator"
if not is_planner:
    for role_row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        if role_row.get("role") in PLANNER_ROLES:
            is_planner = True

allowed = is_planner
if not allowed:
    caller = frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employment_type"],
        as_dict=True,
    )
    plan_project = plan_row.get("project")
    if (
        caller
        and caller.get("employment_type") == "Casual"
        and plan_project
        and frappe.db.exists(
            "Event Crew Member",
            {
                "parent": plan_project,
                "parenttype": "Project",
                "employee": caller.get("name"),
                "is_team_leader": 1,
            },
        )
    ):
        allowed = True

if not allowed:
    frappe.throw(
        "Only the Project Manager, Security Supervisor or this event's team leader can complete this plan."
    )

raw_arrived = frappe.form_dict.get("vehicle_arrived")
if raw_arrived is None or raw_arrived == "":
    frappe.throw("Confirm whether the vehicle arrived.")
raw_tasks = frappe.form_dict.get("tasks_completed")
if raw_tasks is None or raw_tasks == "":
    frappe.throw("Confirm whether all tasks and deliveries were completed.")


def to_bool(value):
    if value is True:
        return True
    if value in (1, "1", "true", "True", "yes", "Yes"):
        return True
    return False


vehicle_arrived = to_bool(raw_arrived)
tasks_completed = to_bool(raw_tasks)

actual_notes = (frappe.form_dict.get("actual_notes") or "").strip()
if len(actual_notes) > 1000:
    actual_notes = actual_notes[:1000]

doc = frappe.get_doc("Vehicle Plan", plan_id)
doc.status = "Completed"
doc.vehicle_arrived = 1 if vehicle_arrived else 0
doc.tasks_completed = 1 if tasks_completed else 0
doc.actual_notes = actual_notes or None
doc.completed_by = user
doc.completed_by_name = frappe.get_fullname(user) or user
doc.completed_on = frappe.utils.now_datetime()
doc.flags.ignore_permissions = True
doc.save()

plate = frappe.db.get_value("Vehicle", doc.get("vehicle"), "license_plate") or doc.get("vehicle")
project_name = (
    frappe.db.get_value("Project", doc.get("project"), "project_name")
    if doc.get("project")
    else None
)
frappe.flags.result = {
    "ok": True,
    "data": {
        "id": doc.name,
        "date": str(doc.get("plan_date")) if doc.get("plan_date") else None,
        "vehicle": doc.get("vehicle"),
        "plate": plate,
        "project": doc.get("project"),
        "projectName": project_name,
        "driverName": doc.get("driver_name"),
        "destination": doc.get("destination"),
        "purpose": doc.get("purpose"),
        "notes": doc.get("notes"),
        "status": doc.status,
        "vehicleArrived": vehicle_arrived,
        "tasksCompleted": tasks_completed,
        "actualNotes": doc.get("actual_notes"),
        "completedBy": doc.get("completed_by"),
        "completedByName": doc.get("completed_by_name"),
        "completedOn": str(doc.get("completed_on")) if doc.get("completed_on") else None,
        "canComplete": True,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
