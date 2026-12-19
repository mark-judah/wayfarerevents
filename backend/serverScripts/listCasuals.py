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
is_team_leader = False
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
                "parenttype": "Project",
                "employee": caller.get("name"),
                "is_team_leader": 1,
            },
        )
    ):
        allowed = True
        is_team_leader = True
if not allowed:
    frappe.throw("Not permitted.")

group = (frappe.form_dict.get("group") or "all").strip()
if group not in ("all", "withEvent", "noEvent"):
    frappe.throw("Unknown casual group.")

employment_type_filter = (frappe.form_dict.get("type") or "all").strip()
if employment_type_filter not in ("all", "casual", "permanent"):
    frappe.throw("Unknown employment type filter.")
if is_team_leader:
    # Team leaders add casual crew only, never permanent staff.
    employment_type_filter = "casual"

search_text = (frappe.form_dict.get("q") or "").strip()
if len(search_text) > 80:
    search_text = search_text[:80]

try:
    limit = int(frappe.form_dict.get("limit") or 50)
except Exception:
    limit = 50
if limit < 1:
    limit = 1
if limit > 200:
    limit = 200

try:
    offset = int(frappe.form_dict.get("offset") or 0)
except Exception:
    offset = 0
if offset < 0:
    offset = 0
if offset > 5000:
    offset = 5000

meta = frappe.get_meta("Employee")
present = {}
for field in meta.fields:
    present[field.fieldname] = 1

extra_fields = []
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
        extra_fields.append(candidate)

select_sql = "e.name, e.employee_name"
for field in extra_fields:
    select_sql = select_sql + ", e.`" + field + "`"

has_crew = frappe.db.exists("DocType", "Event Crew Member")
where_sql = "1 = 1"
if employment_type_filter == "casual":
    where_sql = where_sql + " AND e.employment_type = 'Casual'"
elif employment_type_filter == "permanent":
    where_sql = where_sql + " AND e.employment_type != 'Casual'"
if group == "withEvent":
    if not has_crew:
        frappe.throw("Crew assignments are not available on this site.")
    where_sql = (
        where_sql
        + " AND EXISTS (SELECT 1 FROM `tabEvent Crew Member` c"
        + " WHERE c.employee = e.name AND c.parenttype = 'Project')"
    )
elif group == "noEvent":
    if not has_crew:
        frappe.throw("Crew assignments are not available on this site.")
    where_sql = (
        where_sql
        + " AND NOT EXISTS (SELECT 1 FROM `tabEvent Crew Member` c"
        + " WHERE c.employee = e.name AND c.parenttype = 'Project')"
    )

search_sql = ""
query_params = {"limit_plus": limit + 1, "offset": offset}
if search_text:
    pattern = "%" + search_text + "%"
    search_sql = (
        " AND (e.employee_name LIKE %(pattern)s"
        + " OR e.name LIKE %(pattern)s"
        + " OR e.cell_number LIKE %(pattern)s"
        + " OR " + ("e.custom_id_number LIKE %(pattern)s" if "custom_id_number" in present else "1 = 0")
        + ")"
    )
    query_params["pattern"] = pattern

query = (
    "SELECT "
    + select_sql
    + " FROM `tabEmployee` e WHERE "
    + where_sql
    + search_sql
    + " ORDER BY e.employee_name ASC LIMIT %(limit_plus)s OFFSET %(offset)s"
)
rows = frappe.db.sql(query, query_params, as_dict=True)
has_more = len(rows) > limit
if has_more:
    rows = rows[:limit]

names = []
for row in rows:
    names.append(row.get("name"))

crew = []
if names and has_crew:
    crew_meta = frappe.get_meta("Event Crew Member")
    crew_present = {}
    for field in crew_meta.fields:
        crew_present[field.fieldname] = 1
    crew_fields = ["parent", "employee"]
    for candidate in ("employee_name", "role", "days", "rate", "amount", "is_team_leader"):
        if candidate in crew_present:
            crew_fields.append(candidate)
    crew = frappe.get_all(
        "Event Crew Member",
        filters={"parenttype": "Project", "employee": ["in", names]},
        fields=crew_fields,
    )

parent_names = []
for row in crew:
    parent = row.get("parent")
    if parent and parent not in parent_names:
        parent_names.append(parent)

projects = []
if parent_names:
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
        filters={"name": ["in", parent_names]},
        fields=project_fields,
    )

project_by_name = {}
for project in projects:
    project_by_name[project.get("name")] = project

attendance_by_event = {}
attendance_by_employee = {}
att_meta = frappe.get_meta("Attendance")
has_custom_project = False
for field in att_meta.fields:
    if field.fieldname == "custom_project":
        has_custom_project = True

if names and has_custom_project:
    att_rows = frappe.db.sql(
        """
SELECT a.employee,
       a.custom_project AS project,
       SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_days,
       SUM(CASE WHEN a.status = 'Half Day' THEN 1 ELSE 0 END) AS half_days,
       SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_days,
       MAX(a.attendance_date) AS last_date
FROM `tabAttendance` a
WHERE a.docstatus = 1 AND a.employee IN %(names)s
GROUP BY a.employee, a.custom_project
""",
        {"names": names},
        as_dict=True,
    )
    for item in att_rows:
        employee = item.get("employee")
        project = item.get("project")
        summary = {
            "presentDays": frappe.utils.flt(item.get("present_days")),
            "halfDays": frappe.utils.flt(item.get("half_days")),
            "absentDays": frappe.utils.flt(item.get("absent_days")),
            "lastDate": str(item.get("last_date")) if item.get("last_date") else None,
        }
        attendance_by_event[(employee, project)] = summary
        overall = attendance_by_employee.get(employee)
        if not overall:
            attendance_by_employee[employee] = {
                "presentDays": summary["presentDays"],
                "halfDays": summary["halfDays"],
                "absentDays": summary["absentDays"],
                "lastDate": summary["lastDate"],
            }
        else:
            overall["presentDays"] = overall["presentDays"] + summary["presentDays"]
            overall["halfDays"] = overall["halfDays"] + summary["halfDays"]
            overall["absentDays"] = overall["absentDays"] + summary["absentDays"]
            if summary["lastDate"] and (
                not overall["lastDate"] or summary["lastDate"] > overall["lastDate"]
            ):
                overall["lastDate"] = summary["lastDate"]

crew_by_employee = {}
team_leader_ids = {}
for row in crew:
    employee = row.get("employee")
    items = crew_by_employee.get(employee)
    if not items:
        items = []
        crew_by_employee[employee] = items
    items.append(row)
    if row.get("is_team_leader"):
        team_leader_ids[employee] = True

today = frappe.utils.today()
data = []
for row in rows:
    name = row.get("name")
    items = crew_by_employee.get(name) or []
    event_parents = []
    for item in items:
        parent = item.get("parent")
        if parent and parent not in event_parents:
            event_parents.append(parent)
    event_count = len(event_parents)

    best_item = None
    best_project = None
    best_score = -1
    best_start = ""
    for item in items:
        project = project_by_name.get(item.get("parent"))
        if not project:
            continue
        start = str(project.get("expected_start_date") or "")
        end = str(project.get("expected_end_date") or "")
        active = 1 if (project.get("status") == "Open" and (not end or end >= today)) else 0
        if (
            best_item is None
            or active > best_score
            or (active == best_score and start > best_start)
        ):
            best_item = item
            best_project = project
            best_score = active
            best_start = start

    event = None
    if best_item and best_project:
        project_id = best_project.get("name")
        event = {
            "id": project_id,
            "name": best_project.get("project_name") or project_id,
            "status": best_project.get("status"),
            "startDate": str(best_project.get("expected_start_date"))
            if best_project.get("expected_start_date")
            else None,
            "endDate": str(best_project.get("expected_end_date"))
            if best_project.get("expected_end_date")
            else None,
            "venue": best_project.get("custom_venue"),
            "role": best_item.get("role"),
            "days": frappe.utils.flt(best_item.get("days")),
            "rate": frappe.utils.flt(best_item.get("rate")),
            "amount": frappe.utils.flt(best_item.get("amount")),
            "attendance": attendance_by_event.get((name, project_id))
            or {
                "presentDays": 0,
                "halfDays": 0,
                "absentDays": 0,
                "lastDate": None,
            },
        }

    overall = attendance_by_employee.get(name)
    if not overall:
        overall = {
            "presentDays": 0,
            "halfDays": 0,
            "absentDays": 0,
            "lastDate": None,
        }

    data.append(
        {
            "id": name,
            "name": row.get("employee_name") or name,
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
            "isTeamLeader": bool(team_leader_ids.get(name)),
            "hasEvent": event_count > 0,
            "eventCount": event_count,
            "event": event,
            "attendance": overall,
        }
    )

frappe.flags.result = {
    "ok": True,
    "data": data,
    "meta": {
        "group": group,
        "limit": limit,
        "offset": offset,
        "hasMore": has_more,
        "nextOffset": offset + len(data) if has_more else None,
        "serverTime": frappe.utils.now_datetime().isoformat(),
    },
}
