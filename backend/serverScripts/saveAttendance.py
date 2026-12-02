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

crew = frappe.get_all(
    "Event Crew Member",
    filters={"parent": event_id, "parenttype": "Project"},
    fields=["employee", "employee_name"],
    limit_page_length=0,
)
crew_by_employee = {}
employee_ids = []
for row in crew:
    employee = row.get("employee")
    if employee:
        crew_by_employee[employee] = row
        employee_ids.append(employee)

valid_statuses = ("Present", "Half Day", "Absent")
clean_entries = []
marked_employees = []
for entry in entries:
    employee = (entry.get("employee") or "").strip()
    status = (entry.get("status") or "").strip()
    if not employee:
        frappe.throw("An attendance row has no employee.")
    if employee not in crew_by_employee:
        frappe.throw("That employee is not on this event's crew.")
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
        fields=["name", "employee_name", "company"],
        limit_page_length=0,
    )
    for row in employee_rows:
        employee_info[row.get("name")] = row

existing_by_employee = {}
if marked_employees:
    existing_rows = frappe.get_all(
        "Attendance",
        filters={
            "employee": ["in", marked_employees],
            "attendance_date": date_text,
            "docstatus": ["<", 2],
        },
        fields=["name", "employee", "status", "docstatus", "custom_project"],
    )
    for row in existing_rows:
        existing_by_employee[row.get("employee")] = row

# Validate before writing anything; a later failure would be rolled back anyway,
# but this gives a clean message for the common conflict.
for entry in clean_entries:
    existing = existing_by_employee.get(entry["employee"])
    if existing and existing.get("custom_project") and existing.get("custom_project") != event_id:
        frappe.throw(
            "Attendance for this person is already marked on another event for that date."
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
            "company": info.get("company"),
            "custom_project": event_id,
        }
    )
    doc.flags.ignore_permissions = True
    doc.insert()
    doc.submit()
    saved = saved + 1

frappe.flags.result = {
    "ok": True,
    "data": {"event": event_id, "date": date_text, "saved": saved},
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
