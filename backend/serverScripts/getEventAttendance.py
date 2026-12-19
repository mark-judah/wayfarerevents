ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
    "Projects Manager",
    "Projects User",
    "Project Manager",
    "Wayfarer Project Manager",
    "HR Manager",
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

is_manager = allowed
is_call_leader = False
event_id = (frappe.form_dict.get("event") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")

if not allowed:
    caller = frappe.db.get_value(
        "Employee",
        {"user_id": user},
        ["name", "employment_type"],
        as_dict=True,
    )
    if (
        caller
        and caller.get("employment_type") == "Casual"
        and frappe.db.exists(
            "Event Crew Member",
            {
                "parent": event_id,
                "parenttype": "Project",
                "employee": caller.get("name"),
                "is_team_leader": 1,
            },
        )
    ):
        allowed = True
        is_call_leader = True

if not allowed:
    frappe.throw("Only the Project Manager, HR or this event's team leader can mark attendance.")

shift_name = (frappe.form_dict.get("shift") or "Day").strip()
if shift_name not in ("Day", "Night"):
    frappe.throw("Choose the Day or Night shift.")

date_text = (frappe.form_dict.get("date") or "").strip() or frappe.utils.today()
try:
    attendance_date = frappe.utils.getdate(date_text)
except Exception:
    frappe.throw("That attendance date is not valid.")
if attendance_date > frappe.utils.getdate(frappe.utils.today()):
    frappe.throw("Attendance cannot be marked for a future date.")
date_text = str(attendance_date)

event = frappe.db.get_value(
    "Project",
    event_id,
    ["name", "project_name", "status", "expected_start_date", "expected_end_date"],
    as_dict=True,
)
if not event:
    frappe.throw("Event not found.")

crew_meta = frappe.get_meta("Event Crew Member")
has_leader_field = False
has_shift_field = False
for field in crew_meta.fields:
    if field.fieldname == "is_team_leader":
        has_leader_field = True
    if field.fieldname == "shift":
        has_shift_field = True

crew_fields = ["employee", "employee_name", "role", "days", "rate", "amount"]
if has_leader_field:
    crew_fields.append("is_team_leader")
if has_shift_field:
    crew_fields.append("shift")
all_crew = frappe.get_all(
    "Event Crew Member",
    filters={"parent": event_id, "parenttype": "Project"},
    fields=crew_fields,
    order_by="idx asc",
)

crew = []
seen_crew = {}
for row in all_crew:
    assigned_shift = row.get("shift") or "Day"
    if assigned_shift == "Both" or assigned_shift == shift_name:
        employee_key = row.get("employee")
        if employee_key and seen_crew.get(employee_key):
            continue
        if employee_key:
            seen_crew[employee_key] = 1
        crew.append(row)

employees = []
for row in crew:
    employee = row.get("employee")
    if employee and employee not in employees:
        employees.append(employee)

employee_info = {}
if employees:
    employee_rows = frappe.get_all(
        "Employee",
        filters={"name": ["in", employees]},
        fields=["name", "employment_type", "image", "user_id"],
        limit_page_length=0,
    )
    for row in employee_rows:
        employee_info[row.get("name")] = row


def shift_matches(row_shift):
    row_value = row_shift or "Day"
    return row_value == shift_name


attendance_by_employee = {}
conflict_by_employee = {}
if employees:
    attendance_rows = frappe.get_all(
        "Attendance",
        filters={
            "employee": ["in", employees],
            "attendance_date": date_text,
            "docstatus": ["<", 2],
        },
        fields=["name", "employee", "status", "docstatus", "custom_project", "shift"],
    )
    for row in attendance_rows:
        if not shift_matches(row.get("shift")):
            continue
        employee = row.get("employee")
        project = row.get("custom_project")
        if project and project != event_id:
            conflict_by_employee[employee] = project
        else:
            attendance_by_employee[employee] = row

crew_data = []
summary = {"present": 0, "half": 0, "absent": 0, "unmarked": 0}
for row in crew:
    employee = row.get("employee")
    marked = attendance_by_employee.get(employee)
    if marked:
        status = marked.get("status")
        if status == "Present":
            summary["present"] = summary["present"] + 1
        elif status == "Half Day":
            summary["half"] = summary["half"] + 1
        elif status == "Absent":
            summary["absent"] = summary["absent"] + 1
        else:
            summary["unmarked"] = summary["unmarked"] + 1
    else:
        status = None
        summary["unmarked"] = summary["unmarked"] + 1

    info = employee_info.get(employee) or {}
    photo = info.get("image") or None
    crew_data.append(
        {
            "employee": employee,
            "name": row.get("employee_name") or employee,
            "role": row.get("role"),
            "shift": row.get("shift") or "Day",
            "employmentType": info.get("employment_type") or "Casual",
            "photo": photo,
            "hasPhoto": bool(photo),
            "hasAccount": bool(info.get("user_id")),
            "isTeamLeader": bool(row.get("is_team_leader")) if has_leader_field else False,
            "days": frappe.utils.flt(row.get("days")),
            "rate": frappe.utils.flt(row.get("rate")) if is_manager else None,
            "amount": frappe.utils.flt(row.get("amount")) if is_manager else None,
            "status": status,
            "attendanceId": marked.get("name") if marked else None,
            "docstatus": frappe.utils.cint(marked.get("docstatus")) if marked else None,
            "attendanceProject": marked.get("custom_project") if marked else None,
            "conflictProject": conflict_by_employee.get(employee),
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": {
            "id": event.get("name"),
            "name": event.get("project_name") or event.get("name"),
            "status": event.get("status"),
            "startDate": str(event.get("expected_start_date"))
            if event.get("expected_start_date")
            else None,
            "endDate": str(event.get("expected_end_date"))
            if event.get("expected_end_date")
            else None,
        },
        "date": date_text,
        "shift": shift_name,
        "crew": crew_data,
        "summary": summary,
        "viewer": {"canManage": is_manager, "isTeamLeader": is_call_leader},
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
