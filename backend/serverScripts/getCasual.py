ALLOWED_ROLES = (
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
allowed = user == "Administrator"
if not allowed:
    for role_row in frappe.get_all(
        "Has Role",
        filters={"parent": user, "parenttype": "User"},
        fields=["role"],
    ):
        if role_row.get("role") in ALLOWED_ROLES:
            allowed = True
if not allowed:
    frappe.throw("Not permitted.")

casual_id = (frappe.form_dict.get("id") or "").strip()
if not casual_id:
    frappe.throw("Choose a casual.")

meta = frappe.get_meta("Employee")
present = {}
for field in meta.fields:
    present[field.fieldname] = 1

employee_fields = ["name", "employee_name"]
for candidate in (
    "status",
    "designation",
    "company",
    "cell_number",
    "personal_email",
    "user_id",
    "image",
    "employment_type",
    "date_of_joining",
    "branch",
    "department",
    "custom_id_number",
    "custom_location",
    "custom_next_of_kin",
    "custom_next_of_kin_phone",
):
    if candidate in present:
        employee_fields.append(candidate)

rows = frappe.get_all(
    "Employee",
    filters={"name": casual_id},
    fields=employee_fields,
    limit_page_length=1,
)
if not rows:
    frappe.throw("Person not found.")
row = rows[0]

has_crew = frappe.db.exists("DocType", "Event Crew Member")
crew = []
if has_crew:
    crew_meta = frappe.get_meta("Event Crew Member")
    crew_present = {}
    for field in crew_meta.fields:
        crew_present[field.fieldname] = 1
    crew_fields = ["parent"]
    for candidate in ("employee_name", "role", "days", "rate", "amount", "is_team_leader"):
        if candidate in crew_present:
            crew_fields.append(candidate)
    crew = frappe.get_all(
        "Event Crew Member",
        filters={"parenttype": "Project", "employee": casual_id},
        fields=crew_fields,
    )

att_meta = frappe.get_meta("Attendance")
has_custom_project = False
for field in att_meta.fields:
    if field.fieldname == "custom_project":
        has_custom_project = True

attendance_rows = []
if has_custom_project:
    attendance_rows = frappe.get_all(
        "Attendance",
        filters={"employee": casual_id, "docstatus": 1},
        fields=["name", "attendance_date", "status", "custom_project"],
        order_by="attendance_date desc",
        limit_page_length=200,
    )
else:
    attendance_rows = frappe.get_all(
        "Attendance",
        filters={"employee": casual_id, "docstatus": 1},
        fields=["name", "attendance_date", "status"],
        order_by="attendance_date desc",
        limit_page_length=200,
    )

project_ids = []
for item in crew:
    parent = item.get("parent")
    if parent and parent not in project_ids:
        project_ids.append(parent)
for item in attendance_rows:
    project = item.get("custom_project") if has_custom_project else None
    if project and project not in project_ids:
        project_ids.append(project)

projects = []
if project_ids:
    project_meta = frappe.get_meta("Project")
    project_present = {}
    for field in project_meta.fields:
        project_present[field.fieldname] = 1
    project_fields = ["name"]
    for candidate in (
        "project_name",
        "status",
        "expected_start_date",
        "expected_end_date",
        "custom_venue",
        "event_enquiry",
    ):
        if candidate in project_present:
            project_fields.append(candidate)
    projects = frappe.get_all(
        "Project",
        filters={"name": ["in", project_ids]},
        fields=project_fields,
    )

project_by_name = {}
for project in projects:
    project_by_name[project.get("name")] = project

attendance_by_project = {}
attendance_history = []
overall = {
    "presentDays": 0,
    "halfDays": 0,
    "absentDays": 0,
    "lastDate": None,
}

for item in attendance_rows:
    status = item.get("status")
    date = str(item.get("attendance_date")) if item.get("attendance_date") else None
    project_id = item.get("custom_project") if has_custom_project else None
    project = project_by_name.get(project_id) if project_id else None

    if status == "Present":
        overall["presentDays"] = overall["presentDays"] + 1
    elif status == "Half Day":
        overall["halfDays"] = overall["halfDays"] + 1
    elif status == "Absent":
        overall["absentDays"] = overall["absentDays"] + 1

    if date and (not overall["lastDate"] or date > overall["lastDate"]):
        overall["lastDate"] = date

    if project_id:
        summary = attendance_by_project.get(project_id)
        if not summary:
            summary = {
                "presentDays": 0,
                "halfDays": 0,
                "absentDays": 0,
                "lastDate": None,
            }
            attendance_by_project[project_id] = summary
        if status == "Present":
            summary["presentDays"] = summary["presentDays"] + 1
        elif status == "Half Day":
            summary["halfDays"] = summary["halfDays"] + 1
        elif status == "Absent":
            summary["absentDays"] = summary["absentDays"] + 1
        if date and (not summary["lastDate"] or date > summary["lastDate"]):
            summary["lastDate"] = date

    attendance_history.append(
        {
            "id": item.get("name"),
            "date": date,
            "status": status,
            "project": {
                "id": project_id,
                "name": project.get("project_name") or project_id if project else None,
            }
            if project_id
            else None,
            "projectName": (project.get("project_name") or project_id) if project else None,
        }
    )

today = frappe.utils.today()
is_team_leader = False
for item in crew:
    if item.get("is_team_leader"):
        is_team_leader = True

assignment_rows = []
seen_projects = []
for item in crew:
    project_id = item.get("parent")
    project = project_by_name.get(project_id)
    if not project:
        continue
    if project_id not in seen_projects:
        seen_projects.append(project_id)

    start = str(project.get("expected_start_date") or "")
    end = str(project.get("expected_end_date") or "")
    active = 1 if (project.get("status") == "Open" and (not end or end >= today)) else 0
    summary = attendance_by_project.get(project_id)
    if not summary:
        summary = {
            "presentDays": 0,
            "halfDays": 0,
            "absentDays": 0,
            "lastDate": None,
        }

    assignment_rows.append(
        (
            active,
            start,
            {
                "id": project_id,
                "name": project.get("project_name") or project_id,
                "status": project.get("status"),
                "startDate": str(project.get("expected_start_date"))
                if project.get("expected_start_date")
                else None,
                "endDate": str(project.get("expected_end_date"))
                if project.get("expected_end_date")
                else None,
                "venue": project.get("custom_venue"),
                "role": item.get("role"),
                "days": frappe.utils.flt(item.get("days")),
                "rate": frappe.utils.flt(item.get("rate")),
                "amount": frappe.utils.flt(item.get("amount")),
                "attendance": summary,
            },
        )
    )

assignment_rows.sort(key=lambda item: (item[0], item[1]), reverse=True)
assignments = []
for item in assignment_rows:
    assignments.append(item[2])

frappe.flags.result = {
    "ok": True,
    "data": {
        "employee": {
            "id": row.get("name"),
            "name": row.get("employee_name") or row.get("name"),
            "status": row.get("status"),
            "designation": row.get("designation"),
            "company": row.get("company"),
            "phone": row.get("cell_number"),
            "email": row.get("personal_email"),
            "userId": row.get("user_id"),
            "idNumber": row.get("custom_id_number"),
            "location": row.get("custom_location"),
            "nextOfKin": row.get("custom_next_of_kin"),
            "nextOfKinPhone": row.get("custom_next_of_kin_phone"),
            "employmentType": row.get("employment_type") or "Casual",
            "photo": row.get("image") or None,
            "hasAccount": bool(row.get("user_id")),
            "isTeamLeader": is_team_leader,
            "dateOfJoining": str(row.get("date_of_joining"))
            if row.get("date_of_joining")
            else None,
        },
        "eventCount": len(seen_projects),
        "assignments": assignments,
        "attendance": attendance_history,
        "attendanceSummary": overall,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
