ALLOWED_ROLES = (
    "Administrator",
    "System Manager",
    "Director",
    "Wayfarer Director",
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
if not allowed:
    frappe.throw("Only the Director desk can mark crew attendance.")

event_id = (frappe.form_dict.get("event") or "").strip()
if not event_id:
    frappe.throw("Choose an event.")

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

crew = frappe.get_all(
    "Event Crew Member",
    filters={"parent": event_id, "parenttype": "Project"},
    fields=["employee", "employee_name", "role", "days", "rate", "amount"],
    order_by="idx asc",
)
employees = []
for row in crew:
    employee = row.get("employee")
    if employee and employee not in employees:
        employees.append(employee)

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
        fields=["name", "employee", "status", "docstatus", "custom_project"],
    )
    for row in attendance_rows:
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

    crew_data.append(
        {
            "employee": employee,
            "name": row.get("employee_name") or employee,
            "role": row.get("role"),
            "days": frappe.utils.flt(row.get("days")),
            "rate": frappe.utils.flt(row.get("rate")),
            "amount": frappe.utils.flt(row.get("amount")),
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
        "crew": crew_data,
        "summary": summary,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
