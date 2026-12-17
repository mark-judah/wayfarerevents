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

if not allowed:
    frappe.throw("Only the Project Manager, HR or this event's team leader can mark attendance.")

shift_name = (frappe.form_dict.get("shift") or "Day").strip()
if shift_name not in ("Day", "Night"):
    frappe.throw("Choose the Day or Night shift.")
if not frappe.db.exists("Shift Type", shift_name):
    frappe.throw("The " + shift_name + " shift is not configured.")

date_text = (frappe.form_dict.get("date") or "").strip() or frappe.utils.today()
try:
    attendance_date = frappe.utils.getdate(date_text)
except Exception:
    frappe.throw("That attendance date is not valid.")
if attendance_date > frappe.utils.getdate(frappe.utils.today()):
    frappe.throw("Attendance cannot be marked for a future date.")
date_text = str(attendance_date)

raw_entries = frappe.form_dict.get("entries")
if isinstance(raw_entries, str):
    try:
        entries = json.loads(raw_entries)
    except Exception:
        frappe.throw("Attendance entries are not valid.")
elif isinstance(raw_entries, list):
    entries = raw_entries
else:
    entries = []

if not entries:
    frappe.throw("Mark at least one person.")
if len(entries) > 100:
    frappe.throw("Too many attendance rows in one save.")

if not frappe.db.exists("Project", event_id):
    frappe.throw("Event not found.")

crew_meta = frappe.get_meta("Event Crew Member")
has_shift_field = False
for field in crew_meta.fields:
    if field.fieldname == "shift":
        has_shift_field = True
crew_fields = ["employee", "employee_name"]
if has_shift_field:
    crew_fields.append("shift")
crew = frappe.get_all(
    "Event Crew Member",
    filters={"parent": event_id, "parenttype": "Project"},
    fields=crew_fields,
    limit_page_length=0,
)
crew_by_employee = {}
for row in crew:
    employee = row.get("employee")
    if employee:
        crew_by_employee[employee] = row

valid_statuses = ("Present", "Half Day", "Absent")
clean_entries = []
marked_employees = []
for entry in entries:
    employee = (entry.get("employee") or "").strip()
    status = (entry.get("status") or "").strip()
    if not employee:
        frappe.throw("An attendance row has no employee.")
    if employee not in crew_by_employee:
        frappe.throw("That employee is not on this event's team.")
    crew_row = crew_by_employee.get(employee) or {}
    assigned_shift = crew_row.get("shift") or "Day"
    if assigned_shift != "Both" and assigned_shift != shift_name:
        frappe.throw(
            str(crew_row.get("employee_name") or employee)
            + " is assigned to the "
            + assigned_shift
            + " shift, not "
            + shift_name
            + ". Change their shift in the event team first."
        )
    if status not in valid_statuses:
        frappe.throw("Attendance status must be Present, Half Day or Absent.")
    if employee in marked_employees:
        frappe.throw("The same employee appears twice.")
    marked_employees.append(employee)
    clean_entries.append({"employee": employee, "status": status})

employee_info = {}
if marked_employees:
    employee_rows = frappe.get_all(
        "Employee",
        filters={"name": ["in", marked_employees]},
        fields=["name", "employee_name", "company", "image"],
        limit_page_length=0,
    )
    for row in employee_rows:
        employee_info[row.get("name")] = row
        photo = (row.get("image") or "").strip()
        if not photo:
            frappe.throw(
                "Upload a photo for "
                + str(row.get("employee_name") or row.get("name"))
                + " before marking attendance."
            )

all_existing_by_employee = {}
if marked_employees:
    existing_rows = frappe.get_all(
        "Attendance",
        filters={
            "employee": ["in", marked_employees],
            "attendance_date": date_text,
            "docstatus": ["<", 2],
        },
        fields=["name", "employee", "status", "docstatus", "custom_project", "shift"],
    )
    for row in existing_rows:
        employee = row.get("employee")
        if employee not in all_existing_by_employee:
            all_existing_by_employee[employee] = []
        all_existing_by_employee[employee].append(row)


def row_matches_shift(row):
    row_shift = row.get("shift") or "Day"
    return row_shift == shift_name


existing_by_employee = {}
for employee in marked_employees:
    for row in all_existing_by_employee.get(employee) or []:
        if row_matches_shift(row):
            existing_by_employee[employee] = row
            break

for entry in clean_entries:
    employee = entry["employee"]
    for row in all_existing_by_employee.get(employee) or []:
        if not row_matches_shift(row):
            continue
        if row.get("custom_project") and row.get("custom_project") != event_id:
            frappe.throw(
                "Attendance for this person is already marked on another event for that date and shift."
            )

saved = 0
for entry in clean_entries:
    employee = entry["employee"]
    status = entry["status"]
    info = employee_info.get(employee) or {}
    existing = existing_by_employee.get(employee)

    if existing:
        docstatus = frappe.utils.cint(existing.get("docstatus"))
        existing_project = existing.get("custom_project")
        if docstatus == 1 and existing_project == event_id and existing.get("status") == status:
            continue
        if docstatus == 1:
            old = frappe.get_doc("Attendance", existing.get("name"))
            old.flags.ignore_permissions = True
            old.cancel()
        elif docstatus == 0:
            doc = frappe.get_doc("Attendance", existing.get("name"))
            doc.flags.ignore_permissions = True
            doc.status = status
            doc.shift = shift_name
            if not existing_project:
                doc.custom_project = event_id
            doc.save()
            doc.submit()
            saved = saved + 1
            continue

    doc = frappe.get_doc(
        {
            "doctype": "Attendance",
            "naming_series": "HR-ATT-.YYYY.-",
            "employee": employee,
            "employee_name": info.get("employee_name"),
            "attendance_date": date_text,
            "status": status,
            "shift": shift_name,
            "company": info.get("company"),
            "custom_project": event_id,
        }
    )
    doc.flags.ignore_permissions = True
    doc.insert()
    doc.submit()
    saved = saved + 1

assignments_created = 0
for entry in clean_entries:
    employee = entry["employee"]
    info = employee_info.get(employee) or {}
    existing_assignments = frappe.get_all(
        "Shift Assignment",
        filters={
            "employee": employee,
            "shift_type": shift_name,
            "start_date": ["<=", date_text],
            "status": "Active",
            "docstatus": 1,
        },
        fields=["name", "end_date", "custom_project"],
    )
    covered = False
    for row in existing_assignments:
        end_date = row.get("end_date")
        if end_date and str(end_date) < date_text:
            continue
        covered = True
        break
    if covered:
        continue
    assignment = frappe.get_doc(
        {
            "doctype": "Shift Assignment",
            "employee": employee,
            "employee_name": info.get("employee_name"),
            "company": info.get("company"),
            "shift_type": shift_name,
            "start_date": date_text,
            "end_date": date_text,
            "status": "Active",
            "custom_project": event_id,
        }
    )
    assignment.flags.ignore_permissions = True
    assignment.insert()
    assignment.submit()
    assignments_created = assignments_created + 1

frappe.flags.result = {
    "ok": True,
    "data": {
        "event": event_id,
        "date": date_text,
        "shift": shift_name,
        "saved": saved,
        "assignmentsCreated": assignments_created,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
