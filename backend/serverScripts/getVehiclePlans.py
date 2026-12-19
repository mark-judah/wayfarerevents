ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "Security",
    "Wayfarer Security",
    "Guard",
    "Wayfarer Guard",
    "Security Supervisor",
    "Wayfarer Security Supervisor",
    "Wayfarer Finance",
    "Finance",
    "Accounts Manager",
    "Accounts User",
)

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

allowed = user == "Administrator"
can_complete_role = user == "Administrator"
if not allowed or not can_complete_role:
    for role_row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        role_name = role_row.get("role")
        if role_name in ALLOWED_ROLES:
            allowed = True
        if role_name in PLANNER_ROLES:
            can_complete_role = True
if user == "Administrator":
    allowed = True
    can_complete_role = True

if not frappe.db.exists("DocType", "Vehicle Plan"):
    frappe.throw("Vehicle planning is not configured on this site.")

caller = frappe.db.get_value(
    "Employee",
    {"user_id": user},
    ["name", "employment_type"],
    as_dict=True,
)
led_projects = []
if caller and caller.get("employment_type") == "Casual":
    leader_rows = frappe.get_all(
        "Event Crew Member",
        filters={
            "parenttype": "Project",
            "employee": caller.get("name"),
            "is_team_leader": 1,
        },
        fields=["parent"],
        limit_page_length=0,
    )
    for row in leader_rows:
        parent = row.get("parent")
        if parent and parent not in led_projects:
            led_projects.append(parent)

project = (frappe.form_dict.get("project") or "").strip()
if project and not frappe.db.exists("Project", project):
    frappe.throw("Event not found.")

if not allowed:
    if not led_projects:
        frappe.throw("Not permitted.")
    if project and project not in led_projects:
        frappe.throw(
            "Only the Project Manager, Security Supervisor or this event's team leader can view vehicle plans."
        )

date_raw = (frappe.form_dict.get("date") or "").strip()
try:
    plan_date = str(frappe.utils.getdate(date_raw)) if date_raw else frappe.utils.today()
except Exception:
    frappe.throw("Enter a valid plan date.")

plan_meta = frappe.get_meta("Vehicle Plan")
meta_fieldnames = []
for field in plan_meta.fields:
    meta_fieldnames.append(field.fieldname)

plan_fields = [
    "name",
    "plan_date",
    "vehicle",
    "project",
    "driver_name",
    "destination",
    "purpose",
    "notes",
    "status",
]
actual_fields = [
    "vehicle_arrived",
    "tasks_completed",
    "actual_notes",
    "completed_by",
    "completed_by_name",
    "completed_on",
]
for fieldname in actual_fields:
    if fieldname in meta_fieldnames:
        plan_fields.append(fieldname)

filters = {"plan_date": plan_date, "status": ["!=", "Cancelled"]}
if project:
    filters["project"] = project
elif not allowed:
    filters["project"] = ["in", led_projects]

plans = frappe.get_all(
    "Vehicle Plan",
    filters=filters,
    fields=plan_fields,
    order_by="creation asc",
    limit_page_length=200,
)

vehicle_ids = []
project_ids = []
for row in plans:
    if row.get("vehicle") and row.get("vehicle") not in vehicle_ids:
        vehicle_ids.append(row.get("vehicle"))
    if row.get("project") and row.get("project") not in project_ids:
        project_ids.append(row.get("project"))

vehicle_info = {}
if vehicle_ids:
    vehicle_meta = frappe.get_meta("Vehicle")
    vehicle_fields = ["name", "license_plate"]
    has_type = False
    for field in vehicle_meta.fields:
        if field.fieldname == "custom_vehicle_type":
            has_type = True
    if has_type:
        vehicle_fields.append("custom_vehicle_type")
    for row in frappe.get_all(
        "Vehicle",
        filters={"name": ["in", vehicle_ids]},
        fields=vehicle_fields,
        limit_page_length=500,
    ):
        info = {"plate": row.get("license_plate") or row.get("name")}
        if has_type:
            info["vehicleType"] = row.get("custom_vehicle_type")
        else:
            info["vehicleType"] = None
        vehicle_info[row.get("name")] = info

project_names = {}
if project_ids:
    for row in frappe.get_all(
        "Project",
        filters={"name": ["in", project_ids]},
        fields=["name", "project_name"],
        limit_page_length=500,
    ):
        project_names[row.get("name")] = row.get("project_name") or row.get("name")

plan_data = []
for row in plans:
    v = vehicle_info.get(row.get("vehicle")) or {}
    status = row.get("status") or "Planned"
    completed = status == "Completed"
    plan_project = row.get("project")
    can_complete = False
    if status != "Cancelled":
        if can_complete_role:
            can_complete = True
        elif plan_project and plan_project in led_projects:
            can_complete = True
    completed_on = row.get("completed_on") if "completed_on" in meta_fieldnames else None
    completed_by = row.get("completed_by") if "completed_by" in meta_fieldnames else None
    completed_by_name = (
        row.get("completed_by_name") if "completed_by_name" in meta_fieldnames else None
    )
    plan_data.append(
        {
            "id": row.get("name"),
            "date": str(row.get("plan_date")) if row.get("plan_date") else plan_date,
            "vehicle": row.get("vehicle"),
            "plate": v.get("plate") or row.get("vehicle"),
            "vehicleType": v.get("vehicleType"),
            "project": plan_project,
            "projectName": project_names.get(plan_project) if plan_project else None,
            "driverName": row.get("driver_name"),
            "destination": row.get("destination"),
            "purpose": row.get("purpose"),
            "notes": row.get("notes"),
            "status": status,
            "vehicleArrived": bool(row.get("vehicle_arrived"))
            if completed and "vehicle_arrived" in meta_fieldnames
            else None,
            "tasksCompleted": bool(row.get("tasks_completed"))
            if completed and "tasks_completed" in meta_fieldnames
            else None,
            "actualNotes": row.get("actual_notes") or None
            if completed and "actual_notes" in meta_fieldnames
            else None,
            "completedBy": completed_by or None,
            "completedByName": completed_by_name or completed_by or None,
            "completedOn": str(completed_on) if completed_on else None,
            "canComplete": can_complete,
        }
    )

vehicle_choices = []
vehicle_meta = frappe.get_meta("Vehicle")
vehicle_fields = ["name", "license_plate"]
has_type = False
for field in vehicle_meta.fields:
    if field.fieldname == "custom_vehicle_type":
        has_type = True
if has_type:
    vehicle_fields.append("custom_vehicle_type")
for row in frappe.get_all(
    "Vehicle",
    fields=vehicle_fields,
    order_by="license_plate asc",
    limit_page_length=300,
):
    vehicle_choices.append(
        {
            "id": row.get("name"),
            "plate": row.get("license_plate") or row.get("name"),
            "vehicleType": row.get("custom_vehicle_type") if has_type else None,
        }
    )

purposes = []
if frappe.db.exists("DocType", "Vehicle Plan Purpose"):
    for row in frappe.get_all(
        "Vehicle Plan Purpose",
        filters={"enabled": 1},
        fields=["purpose"],
        order_by="purpose asc",
        limit_page_length=200,
    ):
        if row.get("purpose"):
            purposes.append(row.get("purpose"))

frappe.flags.result = {
    "ok": True,
    "data": {
        "date": plan_date,
        "plans": plan_data,
        "vehicles": vehicle_choices,
        "purposes": purposes,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
