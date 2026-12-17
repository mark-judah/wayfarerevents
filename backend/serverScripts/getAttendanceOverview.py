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
if not allowed:
    frappe.throw("Only the Director desk can mark crew attendance.")

date_text = (frappe.form_dict.get("date") or "").strip() or frappe.utils.today()
try:
    attendance_date = frappe.utils.getdate(date_text)
except Exception:
    frappe.throw("That attendance date is not valid.")
if attendance_date > frappe.utils.getdate(frappe.utils.today()):
    frappe.throw("Attendance cannot be marked for a future date.")
date_text = str(attendance_date)

# Events running on the chosen day, plus any event that already has
# attendance recorded for that day (so completed work stays visible).
event_rows = frappe.db.sql(
    """
SELECT p.name, p.project_name, p.status,
       p.expected_start_date, p.expected_end_date
FROM `tabProject` p
WHERE p.status != 'Cancelled'
  AND (
    (
      p.expected_start_date IS NOT NULL
      AND p.expected_start_date <= %(date)s
      AND (p.expected_end_date IS NULL OR p.expected_end_date >= %(date)s)
    )
    OR EXISTS (
      SELECT 1
      FROM `tabAttendance` a
      WHERE a.custom_project = p.name
        AND a.attendance_date = %(date)s
        AND a.docstatus < 2
    )
  )
ORDER BY p.expected_start_date DESC, p.name DESC
LIMIT 200
""",
    {"date": date_text},
    as_dict=True,
)

event_ids = []
for row in event_rows:
    event_ids.append(row.get("name"))

crew_by_project = {}
employees = []
if event_ids:
    crew_rows = frappe.db.sql(
        """
SELECT parent, employee, employee_name, role, days, rate, amount
FROM `tabEvent Crew Member`
WHERE parenttype = 'Project' AND parent IN %(projects)s
ORDER BY parent, idx
""",
        {"projects": event_ids},
        as_dict=True,
    )
    seen_crew = set()
    for row in crew_rows:
        project = row.get("parent")
        employee = row.get("employee")
        if not project or not employee:
            continue
        key = project + "|" + employee
        if key in seen_crew:
            continue
        seen_crew.add(key)
        if project not in crew_by_project:
            crew_by_project[project] = []
        crew_by_project[project].append(row)
        if employee not in employees:
            employees.append(employee)

attendance_by_key = {}
if event_ids:
    attendance_rows = frappe.db.sql(
        """
SELECT employee, status, custom_project
FROM `tabAttendance`
WHERE attendance_date = %(date)s
  AND docstatus < 2
  AND custom_project IN %(projects)s
""",
        {"date": date_text, "projects": event_ids},
        as_dict=True,
    )
    for row in attendance_rows:
        employee = row.get("employee")
        project = row.get("custom_project")
        if employee and project:
            attendance_by_key[project + "|" + employee] = row.get("status")

events = []
totals = {"present": 0, "half": 0, "absent": 0, "unmarked": 0}

for row in event_rows:
    project = row.get("name")
    crew = crew_by_project.get(project) or []
    if not crew:
        continue

    summary = {"present": 0, "half": 0, "absent": 0, "unmarked": 0}
    for member in crew:
        status = attendance_by_key.get(project + "|" + member.get("employee"))
        if status == "Present":
            summary["present"] = summary["present"] + 1
        elif status == "Half Day":
            summary["half"] = summary["half"] + 1
        elif status == "Absent":
            summary["absent"] = summary["absent"] + 1
        else:
            summary["unmarked"] = summary["unmarked"] + 1

    totals["present"] = totals["present"] + summary["present"]
    totals["half"] = totals["half"] + summary["half"]
    totals["absent"] = totals["absent"] + summary["absent"]
    totals["unmarked"] = totals["unmarked"] + summary["unmarked"]

    start_text = str(row.get("expected_start_date")) if row.get("expected_start_date") else None
    end_text = str(row.get("expected_end_date")) if row.get("expected_end_date") else None
    live = bool(
        row.get("status") == "Open"
        and start_text
        and start_text <= date_text
        and (end_text is None or end_text >= date_text)
    )

    events.append(
        {
            "event": {
                "id": project,
                "name": row.get("project_name") or project,
                "status": row.get("status"),
                "startDate": start_text,
                "endDate": end_text,
            },
            "crewCount": len(crew),
            "marked": summary["present"] + summary["half"] + summary["absent"],
            "summary": summary,
            "complete": summary["unmarked"] == 0,
            "live": live,
        }
    )

events.sort(
    key=lambda item: (
        0 if item.get("live") else 1,
        1 if item.get("complete") else 0,
        (item.get("event", {}).get("name") or "").lower(),
    )
)

frappe.flags.result = {
    "ok": True,
    "data": {
        "date": date_text,
        "events": events,
        "summary": totals,
    },
    "meta": {"serverTime": frappe.utils.now_datetime().isoformat()},
}
