employee = frappe.db.get_value(
    "Employee",
    {"user_id": frappe.session.user},
    ["name", "employee_name", "company", "status", "employment_type"],
    as_dict=True,
)
if not employee:
    frappe.throw("No Employee record is linked to this account.")

employee_id = employee.get("name")

crew_meta = frappe.get_meta("Event Crew Member")
has_leader_field = False
for field in crew_meta.fields:
    if field.fieldname == "is_team_leader":
        has_leader_field = True

crew_fields = ["parent", "role", "days", "rate", "amount"]
if has_leader_field:
    crew_fields.append("is_team_leader")

crew = frappe.get_all(
    "Event Crew Member",
    filters={"parenttype": "Project", "employee": employee_id},
    fields=crew_fields,
)

project_ids = []
for row in crew:
    parent = row.get("parent")
    if parent and parent not in project_ids:
        project_ids.append(parent)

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

# One row per project even if the crew table has more than one row for it.
crew_by_project = {}
for row in crew:
    project_id = row.get("parent")
    if not project_id:
        continue
    item = crew_by_project.get(project_id)
    if not item:
        item = {"role": None, "days": 0, "rate": 0, "amount": 0, "isTeamLeader": False}
        crew_by_project[project_id] = item
    item["days"] = frappe.utils.flt(item.get("days")) + frappe.utils.flt(row.get("days"))
    item["amount"] = frappe.utils.flt(item.get("amount")) + frappe.utils.flt(row.get("amount"))
    if not item.get("role") and row.get("role"):
        item["role"] = row.get("role")
    if not item.get("rate") and row.get("rate"):
        item["rate"] = frappe.utils.flt(row.get("rate"))
    if row.get("is_team_leader"):
        item["isTeamLeader"] = True

attendance_by_project = {}
att_meta = frappe.get_meta("Attendance")
has_custom_project = False
for field in att_meta.fields:
    if field.fieldname == "custom_project":
        has_custom_project = True

if project_ids and has_custom_project:
    attendance_rows = frappe.db.sql(
        """
SELECT custom_project AS project,
       SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS present_days,
       SUM(CASE WHEN status = 'Half Day' THEN 1 ELSE 0 END) AS half_days,
       SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) AS absent_days
FROM `tabAttendance`
WHERE employee = %(employee)s AND docstatus = 1 AND custom_project IN %(projects)s
GROUP BY custom_project
""",
        {"employee": employee_id, "projects": project_ids},
        as_dict=True,
    )
    for row in attendance_rows:
        attendance_by_project[row.get("project")] = {
            "presentDays": frappe.utils.flt(row.get("present_days")),
            "halfDays": frappe.utils.flt(row.get("half_days")),
            "absentDays": frappe.utils.flt(row.get("absent_days")),
        }

today = frappe.utils.today()
assignments = []
for project_id in project_ids:
    project = project_by_name.get(project_id)
    if not project:
        continue
    start = str(project.get("expected_start_date") or "")
    end = str(project.get("expected_end_date") or "")
    active = 1 if (project.get("status") == "Open" and (not end or end >= today)) else 0
    crew_row = crew_by_project.get(project_id) or {}
    attendance = attendance_by_project.get(project_id) or {
        "presentDays": 0,
        "halfDays": 0,
        "absentDays": 0,
    }
    assignments.append(
        (
            -active,
            start or "9999-12-31",
            {
                "id": project_id,
                "name": project.get("project_name") or project_id,
                "status": project.get("status"),
                "startDate": start or None,
                "endDate": end or None,
                "venue": project.get("custom_venue"),
                "role": crew_row.get("role"),
                "days": frappe.utils.flt(crew_row.get("days")),
                "rate": frappe.utils.flt(crew_row.get("rate")),
                "amount": frappe.utils.flt(crew_row.get("amount")),
                "isTeamLeader": bool(crew_row.get("isTeamLeader")),
                "attendance": attendance,
            },
        )
    )

assignments.sort(key=lambda item: (item[0], item[1]))

frappe.flags.result = {
    "ok": True,
    "data": {
        "employee": {
            "id": employee.get("name"),
            "name": employee.get("employee_name") or employee.get("name"),
            "company": employee.get("company"),
            "status": employee.get("status"),
            "employmentType": employee.get("employment_type"),
        },
        "assignments": [item[2] for item in assignments],
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
